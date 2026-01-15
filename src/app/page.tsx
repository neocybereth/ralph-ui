"use client";

import { useState, useEffect, useCallback } from "react";
import { KanbanColumn } from "@/components/KanbanColumn";
import { AgentPanel } from "@/components/AgentPanel";
import { AddTaskModal } from "@/components/AddTaskModal";

export interface Task {
  id: number;
  title: string;
  body: string;
  labels: string[];
  priority: "p1" | "p2" | "p3" | null;
  status: "ready" | "active" | "review" | "done";
  url: string;
  createdAt: string;
  updatedAt: string;
}

export interface AgentStatus {
  running: boolean;
  currentTask: Task | null;
  activity: string;
  pid: number | null;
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
    pid: null,
  });
  const [progressLog, setProgressLog] = useState<string[]>([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTasks = useCallback(async () => {
    try {
      const response = await fetch("/api/agent-loop");
      if (!response.ok) {
        throw new Error("Failed to fetch tasks");
      }
      const data = await response.json();
      setTasks(data.tasks || []);
      setProgressLog(data.progressLog || []);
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
        setAgentStatus(data);
      }
    } catch {
      // Silently fail for status updates
    }
  }, []);

  useEffect(() => {
    fetchTasks();
    fetchAgentStatus();

    // Auto-refresh every 15 seconds
    const interval = setInterval(() => {
      fetchTasks();
      fetchAgentStatus();
    }, 15000);

    return () => clearInterval(interval);
  }, [fetchTasks, fetchAgentStatus]);

  const handleAgentControl = async (action: "start" | "stop") => {
    try {
      const response = await fetch("/api/agent/control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (response.ok) {
        const data = await response.json();
        setAgentStatus(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to control agent");
    }
  };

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
          <p className="mt-1 text-charcoal-400">
            Manage GitHub issues as agent tasks
          </p>
        </div>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="rounded-lg bg-amber-600 px-4 py-2 font-medium text-charcoal-950 transition-colors hover:bg-amber-500"
        >
          + Add Task
        </button>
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
                color={column.color}
                tasks={getTasksByStatus(column.id)}
                isLoading={isLoading}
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
          />
        </div>
      </div>

      <AddTaskModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={handleAddTask}
      />
    </main>
  );
}
