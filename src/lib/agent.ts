import { spawn, ChildProcess } from "child_process";
import path from "path";
import fs from "fs";

let agentProcess: ChildProcess | null = null;
let currentActivity = "Idle";

export interface AgentStatus {
  running: boolean;
  currentTask: null;
  activity: string;
  pid: number | null;
}

export function getAgentStatus(): AgentStatus {
  return {
    running: agentProcess !== null && !agentProcess.killed,
    currentTask: null,
    activity: currentActivity,
    pid: agentProcess?.pid ?? null,
  };
}

export function startAgent(): AgentStatus {
  if (agentProcess && !agentProcess.killed) {
    return getAgentStatus();
  }

  const ralphPath = path.join(process.cwd(), "ralph");

  if (!fs.existsSync(ralphPath)) {
    currentActivity = "Error: ralph script not found";
    return getAgentStatus();
  }

  currentActivity = "Starting agent...";

  agentProcess = spawn("bash", [ralphPath], {
    cwd: process.cwd(),
    detached: false,
    stdio: ["ignore", "pipe", "pipe"],
  });

  agentProcess.stdout?.on("data", (data) => {
    const output = data.toString().trim();
    if (output) {
      currentActivity = output.slice(-100);
    }
  });

  agentProcess.stderr?.on("data", (data) => {
    const output = data.toString().trim();
    if (output) {
      currentActivity = `Error: ${output.slice(-100)}`;
    }
  });

  agentProcess.on("close", (code) => {
    currentActivity = code === 0 ? "Completed successfully" : `Exited with code ${code}`;
    agentProcess = null;
  });

  agentProcess.on("error", (err) => {
    currentActivity = `Error: ${err.message}`;
    agentProcess = null;
  });

  currentActivity = "Running...";
  return getAgentStatus();
}

export function stopAgent(): AgentStatus {
  if (agentProcess && !agentProcess.killed) {
    agentProcess.kill("SIGTERM");
    currentActivity = "Stopping agent...";

    setTimeout(() => {
      if (agentProcess && !agentProcess.killed) {
        agentProcess.kill("SIGKILL");
      }
    }, 5000);
  }

  return getAgentStatus();
}

export async function readProgressLog(): Promise<string[]> {
  const progressPath = path.join(process.cwd(), "progress.txt");

  try {
    const content = await fs.promises.readFile(progressPath, "utf-8");
    return content
      .split("\n")
      .filter((line) => line.trim())
      .slice(-50);
  } catch {
    return [];
  }
}
