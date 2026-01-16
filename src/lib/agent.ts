import { spawn, ChildProcess } from "child_process";
import path from "path";
import fs from "fs";
import { EventEmitter } from "events";
import { updateIssueStatus, createPullRequest } from "./github";

// Create an event emitter for real-time streaming
export const agentEmitter = new EventEmitter();
agentEmitter.setMaxListeners(50); // Allow multiple SSE connections

let agentProcess: ChildProcess | null = null;
let currentActivity = "Idle";
let currentActivityDetail = "";
let agentOutputLog: string[] = [];
let currentTaskIds: number[] = [];
let completedTaskIds: number[] = [];
const taskBranchMap: Map<number, string> = new Map(); // Maps task ID to branch name
let agentStartTime: Date | null = null;
let lastUpdateTime: Date | null = null;

const MAX_LOG_ENTRIES = 500;

export interface AgentStatus {
  running: boolean;
  currentTask: null;
  activity: string;
  activityDetail: string;
  activityType: string;
  pid: number | null;
  taskIds?: number[];
  startedAt?: string;
  lastUpdate?: string;
}

let currentActivityType = "idle";

export function getAgentStatus(): AgentStatus {
  return {
    running: agentProcess !== null && !agentProcess.killed,
    currentTask: null,
    activity: currentActivity,
    activityDetail: currentActivityDetail,
    activityType: currentActivityType,
    pid: agentProcess?.pid ?? null,
    taskIds: currentTaskIds.length > 0 ? currentTaskIds : undefined,
    startedAt: agentStartTime?.toISOString(),
    lastUpdate: lastUpdateTime?.toISOString(),
  };
}

// Parse Claude CLI output to extract tool usage
// Claude Code outputs things like:
// ⏺ Read(src/file.ts)
// ⏺ Search("query")
// ⏺ Bash(command)
// ⏺ Write(file.ts)
function parseActivity(output: string): {
  activity: string;
  detail: string;
  type: string;
} {
  // Strip ANSI codes for parsing
  const cleanOutput = output.replace(/\x1b\[[0-9;]*m/g, "").trim();

  // Claude Code tool patterns - look for ⏺ Tool(args) pattern
  const toolMatch = cleanOutput.match(/⏺\s*(\w+)\s*\(([^)]*)\)/);
  if (toolMatch) {
    const [, tool, args] = toolMatch;
    const cleanArgs = args.replace(/["']/g, "").trim();

    switch (tool.toLowerCase()) {
      case "read":
        return { activity: "Reading", detail: cleanArgs, type: "read" };
      case "search":
      case "grep":
      case "codebase_search":
        return { activity: "Searching", detail: cleanArgs, type: "search" };
      case "write":
      case "edit":
      case "search_replace":
        return { activity: "Editing", detail: cleanArgs, type: "write" };
      case "bash":
      case "run":
      case "terminal":
        return { activity: "Running", detail: cleanArgs, type: "terminal" };
      case "list":
      case "ls":
      case "glob":
        return { activity: "Listing", detail: cleanArgs, type: "list" };
      default:
        return { activity: tool, detail: cleanArgs, type: "tool" };
    }
  }

  // Alternative patterns without ⏺
  // Pattern: "Running: command" or "Searching: query"
  const colonMatch = cleanOutput.match(
    /^(Reading|Searching|Editing|Running|Writing|Listing)[:\s]+(.+)/i
  );
  if (colonMatch) {
    return {
      activity: colonMatch[1],
      detail: colonMatch[2].slice(0, 100),
      type: colonMatch[1].toLowerCase(),
    };
  }

  // Pattern: read_file, search, etc in the output
  const readMatch = cleanOutput.match(
    /read(?:_file|ing)?[:\s(]+["']?([^"'\s)]+)/i
  );
  if (readMatch) {
    return { activity: "Reading", detail: readMatch[1], type: "read" };
  }

  const searchMatch = cleanOutput.match(
    /(?:search|grep|codebase_search)[:\s(]+["']?([^"'\n)]+)/i
  );
  if (searchMatch) {
    return {
      activity: "Searching",
      detail: searchMatch[1].slice(0, 80),
      type: "search",
    };
  }

  const writeMatch = cleanOutput.match(
    /(?:write|edit|search_replace)[:\s(]+["']?([^"'\s)]+)/i
  );
  if (writeMatch) {
    return { activity: "Editing", detail: writeMatch[1], type: "write" };
  }

  const bashMatch = cleanOutput.match(
    /(?:bash|run_terminal|running)[:\s(]+["']?([^"'\n)]+)/i
  );
  if (bashMatch) {
    return {
      activity: "Running",
      detail: bashMatch[1].slice(0, 80),
      type: "terminal",
    };
  }

  // Look for file paths being accessed
  const filePathMatch = cleanOutput.match(
    /(?:^|\s)([\w./]+\.[a-z]{1,4})(?:\s|$|:)/i
  );
  if (filePathMatch && cleanOutput.length < 200) {
    return { activity: "Working on", detail: filePathMatch[1], type: "file" };
  }

  // Thinking indicator
  if (
    cleanOutput.includes("thinking") ||
    cleanOutput.includes("...") ||
    cleanOutput.length < 10
  ) {
    return { activity: "Thinking", detail: "", type: "thinking" };
  }

  // Default: show truncated output
  if (cleanOutput.length > 0) {
    return {
      activity: "Working",
      detail: cleanOutput.slice(0, 100),
      type: "default",
    };
  }

  return { activity: "Idle", detail: "", type: "idle" };
}

function appendToLog(message: string, type: string = "output") {
  const lines = message.split("\n").filter((line) => line.trim());
  const timestamp = new Date().toISOString();
  lastUpdateTime = new Date();

  for (const line of lines) {
    // Strip ANSI codes for cleaner log display
    const cleanLine = line.replace(/\x1b\[[0-9;]*m/g, "").trim();
    if (!cleanLine) continue;

    agentOutputLog.push(cleanLine);

    // Emit event for SSE streaming
    agentEmitter.emit("output", {
      type,
      message: cleanLine,
      timestamp,
    });
  }

  // Keep only the last MAX_LOG_ENTRIES
  if (agentOutputLog.length > MAX_LOG_ENTRIES) {
    agentOutputLog = agentOutputLog.slice(-MAX_LOG_ENTRIES);
  }
}

function emitStatusUpdate() {
  agentEmitter.emit("status", getAgentStatus());
}

async function moveTaskToReview(taskId: number, branchName?: string) {
  try {
    // If we have a branch name, create a PR first
    if (branchName) {
      try {
        const { prUrl, prNumber } = await createPullRequest(branchName, taskId);
        appendToLog(
          `[agent] Created PR #${prNumber} for issue #${taskId}: ${prUrl}`,
          "system"
        );
      } catch (prError) {
        const errorStr = String(prError);
        if (errorStr.includes("422") && errorStr.includes("head")) {
          appendToLog(
            `[agent] Could not create PR for issue #${taskId}: branch '${branchName}' not found on remote. The sandbox may not have git push credentials configured.`,
            "warning"
          );
        } else {
          appendToLog(
            `[agent] Failed to create PR for issue #${taskId}: ${prError}`,
            "error"
          );
        }
        // Continue with moving to review even if PR creation fails
      }
    }

    // Update issue status to review (adds "review" label)
    await updateIssueStatus(taskId, "review");
    appendToLog(`[agent] Moved issue #${taskId} to Review`, "system");
  } catch (error) {
    appendToLog(
      `[agent] Failed to move issue #${taskId} to Review: ${error}`,
      "error"
    );
  }
}

export function startAgent(taskIds: number[]): AgentStatus {
  if (agentProcess && !agentProcess.killed) {
    return getAgentStatus();
  }

  if (!taskIds || taskIds.length === 0) {
    currentActivity = "Error: No tasks selected";
    currentActivityDetail = "";
    currentActivityType = "error";
    return getAgentStatus();
  }

  const ralphPath = path.join(process.cwd(), "ralph");

  if (!fs.existsSync(ralphPath)) {
    currentActivity = "Error: ralph script not found";
    currentActivityDetail = "";
    currentActivityType = "error";
    return getAgentStatus();
  }

  // Store the task IDs being processed
  currentTaskIds = taskIds;
  completedTaskIds = [];
  taskBranchMap.clear();
  agentStartTime = new Date();
  lastUpdateTime = new Date();

  // Clear the log when starting a new agent run
  agentOutputLog = [];
  currentActivity = "Starting";
  currentActivityDetail = `Tasks: #${taskIds.join(", #")}`;
  currentActivityType = "starting";

  appendToLog(
    `Starting Ralph agent for tasks: #${taskIds.join(", #")}`,
    "system"
  );
  emitStatusUpdate();

  // Pass task IDs as arguments to the ralph script
  agentProcess = spawn("bash", [ralphPath, ...taskIds.map(String)], {
    cwd: process.cwd(),
    detached: false,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      // Disable output buffering in child processes
      PYTHONUNBUFFERED: "1",
      NODE_ENV: process.env.NODE_ENV,
      // Force unbuffered output
      TERM: "dumb",
    },
  });

  agentProcess.stdout?.on("data", (data) => {
    const output = data.toString();
    if (output.trim()) {
      appendToLog(output.trim(), "stdout");

      // Parse and update activity with detail
      const parsed = parseActivity(output);
      if (parsed.activity !== "Idle") {
        currentActivity = parsed.activity;
        currentActivityDetail = parsed.detail;
        currentActivityType = parsed.type;
        emitStatusUpdate();
      }

      // Detect task completion and move to review
      const taskCompleteMatch = output.match(/Issue #(\d+) completed!/);
      if (taskCompleteMatch) {
        const completedTaskId = parseInt(taskCompleteMatch[1], 10);
        if (!completedTaskIds.includes(completedTaskId)) {
          completedTaskIds.push(completedTaskId);
          const branchName = taskBranchMap.get(completedTaskId);
          moveTaskToReview(completedTaskId, branchName);
        }
      }

      // Detect TASK_COMPLETE promise with branch name
      // Format: <promise>TASK_COMPLETE:branch-name</promise> or <promise>TASK_COMPLETE</promise>
      const taskCompletePromiseMatch = output.match(
        /<promise>TASK_COMPLETE(?::([^<]+))?<\/promise>/
      );
      if (taskCompletePromiseMatch) {
        const branchName = taskCompletePromiseMatch[1]?.trim();
        appendToLog(
          `Task marked as complete!${
            branchName ? ` Branch: ${branchName}` : ""
          }`,
          "success"
        );

        // Store the branch name for the current task (last one being processed)
        if (branchName && currentTaskIds.length > 0) {
          // The ralph script processes tasks sequentially, so we track which task this is for
          // by finding the first incomplete task
          const incompleteTaskId = currentTaskIds.find(
            (id) => !completedTaskIds.includes(id)
          );
          if (incompleteTaskId) {
            taskBranchMap.set(incompleteTaskId, branchName);
          }
        }

        currentActivity = "Completed";
        currentActivityDetail = "Task finished successfully";
        currentActivityType = "success";
        emitStatusUpdate();
      }
    }
  });

  agentProcess.stderr?.on("data", (data) => {
    const output = data.toString().trim();
    if (output) {
      appendToLog(output, "stderr");
      // Update activity for stderr
      if (output.includes("error") || output.includes("Error")) {
        currentActivity = "Error";
        currentActivityDetail = output.slice(0, 100);
        currentActivityType = "error";
        emitStatusUpdate();
      }
    }
  });

  agentProcess.on("close", async (code) => {
    const message =
      code === 0
        ? "Agent completed successfully"
        : `Agent exited with code ${code}`;
    appendToLog(message, code === 0 ? "success" : "error");
    currentActivity = code === 0 ? "Completed" : "Exited";
    currentActivityDetail = code === 0 ? "Successfully" : `Code ${code}`;
    currentActivityType = code === 0 ? "success" : "error";

    // On successful completion, move ALL remaining tasks to review
    if (code === 0) {
      const remainingTaskIds = currentTaskIds.filter(
        (id) => !completedTaskIds.includes(id)
      );
      if (remainingTaskIds.length > 0) {
        appendToLog(
          `[agent] Moving ${remainingTaskIds.length} remaining task(s) to Review...`,
          "system"
        );
        for (const taskId of remainingTaskIds) {
          const branchName = taskBranchMap.get(taskId);
          await moveTaskToReview(taskId, branchName);
        }
      }
    }

    // Clean up state
    agentProcess = null;
    const processedTaskIds = [...currentTaskIds]; // Save for event
    currentTaskIds = [];
    completedTaskIds = [];
    taskBranchMap.clear();
    emitStatusUpdate();

    // Emit done event with processed task IDs
    agentEmitter.emit("done", { code, message, taskIds: processedTaskIds });
  });

  agentProcess.on("error", (err) => {
    appendToLog(`Process error: ${err.message}`, "error");
    currentActivity = "Error";
    currentActivityDetail = err.message;
    currentActivityType = "error";
    agentProcess = null;
    emitStatusUpdate();
  });

  currentActivity = "Running";
  currentActivityDetail = "Initializing...";
  currentActivityType = "running";
  emitStatusUpdate();
  return getAgentStatus();
}

export function stopAgent(): AgentStatus {
  if (agentProcess && !agentProcess.killed) {
    appendToLog("Stop requested by user", "system");
    agentProcess.kill("SIGTERM");
    currentActivity = "Stopping";
    currentActivityDetail = "Sending stop signal...";
    currentActivityType = "stopping";
    emitStatusUpdate();

    setTimeout(() => {
      if (agentProcess && !agentProcess.killed) {
        agentProcess.kill("SIGKILL");
        appendToLog("Agent forcefully killed", "system");
      }
    }, 5000);
  }

  return getAgentStatus();
}

export async function readProgressLog(): Promise<string[]> {
  // Return the agent's actual output log
  return agentOutputLog;
}

// Get log entries since a certain index (for efficient polling fallback)
export function getLogSince(index: number): {
  entries: string[];
  nextIndex: number;
} {
  const entries = agentOutputLog.slice(index);
  return {
    entries,
    nextIndex: agentOutputLog.length,
  };
}
