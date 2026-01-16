"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { KanbanColumn } from "@/components/KanbanColumn";
import { AgentPanel } from "@/components/AgentPanel";
import { AddTaskModal } from "@/components/AddTaskModal";
import { SettingsModal } from "@/components/SettingsModal";
import { useAgentStream, type StreamOutput } from "@/lib/useAgentStream";

export interface Task {
  id: number;
  title: string;
  body: string;
  labels: string[];
  priority: "p1" | "p2" | "p3" | null;
  status: "ready" | "active" | "review" | "done";
  url: string;
  prUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AgentStatus {
  running: boolean;
  currentTask: Task | null;
  activity: string;
  activityDetail: string;
  activityType: string;
  pid: number | null;
  taskIds?: number[];
  startedAt?: string;
  lastUpdate?: string;
}

const COLUMNS = [
  { id: "ready", title: "Ready", color: "bg-charcoal-600" },
  { id: "active", title: "Active", color: "bg-amber-600" },
  { id: "review", title: "Review", color: "bg-blue-600" },
  { id: "done", title: "Done", color: "bg-green-600" },
] as const;

export default function Dashboard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [agentStatus, setAgentStatus] = useState<AgentStatus>({
    running: false,
    currentTask: null,
    activity: "Idle",
    activityDetail: "",
    activityType: "idle",
    pid: null,
  });
  const [progressLog, setProgressLog] = useState<string[]>([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [repoName, setRepoName] = useState<string | null>(null);
  const [isConfigured, setIsConfigured] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<number>>(new Set());
  const logInitialized = useRef(false);

  // Use SSE for real-time agent updates
  const { isConnected } = useAgentStream({
    enabled: true,
    onOutput: useCallback((output: StreamOutput) => {
      setProgressLog((prev) => {
        // On init, replace the log if not already initialized
        if (output.type === "init" && !logInitialized.current) {
          return [...prev, output.message];
        }
        // Append new output
        const newLog = [...prev, output.message];
        // Keep last 500 entries
        return newLog.slice(-500);
      });
      logInitialized.current = true;
    }, []),
    onStatus: useCallback((status: AgentStatus) => {
      setAgentStatus(status);
    }, []),
    onDone: useCallback(() => {
      // Refresh tasks when agent completes
      fetchTasks();
    }, []),
  });

  const fetchTasks = useCallback(async () => {
    try {
      const response = await fetch("/api/agent-loop");
      if (!response.ok) {
        throw new Error("Failed to fetch tasks");
      }
      const data = await response.json();
      setTasks(data.tasks || []);
      // Only set progress log from API if SSE hasn't initialized yet
      if (!logInitialized.current && data.progressLog?.length > 0) {
        setProgressLog(data.progressLog);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchAgentStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/agent/control");
      if (response.ok) {
        const data = await response.json();
        // Only update if SSE isn't connected
        if (!isConnected) {
          setAgentStatus(data);
        }
      }
    } catch {
      // Silently fail for status updates
    }
  }, [isConnected]);

  const fetchSettings = useCallback(async () => {
    try {
      const response = await fetch("/api/settings");
      if (response.ok) {
        const data = await response.json();
        setRepoName(data.repo || null);
        setIsConfigured(data.isConfigured);
      }
    } catch {
      // Silently fail
    }
  }, []);

  useEffect(() => {
    fetchTasks();
    fetchAgentStatus();
    fetchSettings();

    // Auto-refresh tasks every 30 seconds (SSE handles agent updates)
    const interval = setInterval(() => {
      fetchTasks();
      // Only poll agent status if SSE is disconnected
      if (!isConnected) {
        fetchAgentStatus();
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchTasks, fetchAgentStatus, fetchSettings, isConnected]);

  const handleTaskSelect = useCallback((taskId: number, selected: boolean) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (selected) {
        next.add(taskId);
      } else {
        next.delete(taskId);
      }
      return next;
    });
  }, []);

  const handleAgentControl = async (action: "start" | "stop") => {
    try {
      // Get the selected active tasks
      const activeTasks = tasks.filter(t => t.status === "active");
      const selectedActiveTasks = activeTasks.filter(t => selectedTaskIds.has(t.id));
      
      if (action === "start" && selectedActiveTasks.length === 0) {
        setError("Please select at least one task from the Active column to start the agent");
        return;
      }

      // Clear log on new start
      if (action === "start") {
        setProgressLog([]);
        logInitialized.current = false;
      }

      const response = await fetch("/api/agent/control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          action,
          taskIds: action === "start" ? selectedActiveTasks.map(t => t.id) : undefined,
        }),
      });
      if (response.ok) {
        const data = await response.json();
        setAgentStatus(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to control agent");
    }
  };

  const handleClearLog = useCallback(() => {
    setProgressLog([]);
  }, []);

  const handleAddTask = async (title: string, body: string, priority: string) => {
    try {
      const response = await fetch("/api/agent-loop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, priority }),
      });
      if (response.ok) {
        setIsAddModalOpen(false);
        fetchTasks();
      } else {
        throw new Error("Failed to create task");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create task");
    }
  };

  const handleTaskDrop = async (taskId: number, newStatus: Task["status"]) => {
    // Optimistically update the UI
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId ? { ...task, status: newStatus } : task
      )
    );

    try {
      const response = await fetch(`/api/tasks/${taskId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) {
        throw new Error("Failed to update task status");
      }

      // Refresh to get the latest state
      fetchTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to move task");
      // Revert on error
      fetchTasks();
    }
  };

  const getTasksByStatus = (status: string) => {
    return tasks.filter((task) => task.status === status);
  };

  return (
    <main className="min-h-screen p-6">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="font-display text-4xl font-bold text-amber-400">
            Ralph Agent Dashboard
          </h1>
          <div className="mt-1 flex items-center gap-2">
            {repoName ? (
              <button
                onClick={() => setIsSettingsOpen(true)}
                className="group flex items-center gap-1.5 text-charcoal-400 hover:text-amber-400 transition-colors"
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                </svg>
                <span className="font-mono text-sm">{repoName}</span>
                <svg className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </button>
            ) : (
              <button
                onClick={() => setIsSettingsOpen(true)}
                className="flex items-center gap-1.5 rounded-md bg-amber-600/20 border border-amber-600/50 px-2 py-1 text-amber-400 hover:bg-amber-600/30 transition-colors text-sm"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                Configure GitHub Repository
              </button>
            )}
            {/* SSE connection indicator */}
            <span className={`ml-2 flex items-center gap-1 text-xs ${isConnected ? "text-green-400" : "text-charcoal-500"}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${isConnected ? "bg-green-400 animate-pulse" : "bg-charcoal-500"}`} />
              {isConnected ? "Live" : "Connecting..."}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="rounded-lg border border-charcoal-600 p-2 text-charcoal-400 transition-colors hover:border-charcoal-500 hover:text-charcoal-200"
            title="Settings"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
          <button
            onClick={() => setIsAddModalOpen(true)}
            disabled={!isConfigured}
            className="rounded-lg bg-amber-600 px-4 py-2 font-medium text-charcoal-950 transition-colors hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            + Add Task
          </button>
        </div>
      </header>

      {error && (
        <div className="mb-4 rounded-lg bg-red-900/50 p-4 text-red-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <div className="lg:col-span-3">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {COLUMNS.map((column) => (
              <KanbanColumn
                key={column.id}
                title={column.title}
                status={column.id}
                color={column.color}
                tasks={getTasksByStatus(column.id)}
                isLoading={isLoading}
                selectable={column.id === "active"}
                selectedTaskIds={column.id === "active" ? selectedTaskIds : undefined}
                onTaskSelect={column.id === "active" ? handleTaskSelect : undefined}
                onTaskDrop={handleTaskDrop}
              />
            ))}
          </div>
        </div>

        <div className="lg:col-span-1">
          <AgentPanel
            status={agentStatus}
            progressLog={progressLog}
            onStart={() => handleAgentControl("start")}
            onStop={() => handleAgentControl("stop")}
            onClearLog={handleClearLog}
          />
        </div>
      </div>

      <AddTaskModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={handleAddTask}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSave={() => {
          fetchSettings();
          fetchTasks();
        }}
      />
    </main>
  );
}
