import { AgentStatus } from "@/app/page";
import { ProgressLog } from "./ProgressLog";
import { useMemo } from "react";

interface AgentPanelProps {
  status: AgentStatus;
  progressLog: string[];
  onStart: () => void;
  onStop: () => void;
  onClearLog?: () => void;
}

function formatDuration(startedAt: string | undefined): string {
  if (!startedAt) return "";
  const start = new Date(startedAt);
  const now = new Date();
  const diffMs = now.getTime() - start.getTime();
  const seconds = Math.floor(diffMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  } else if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  }
  return `${seconds}s`;
}

function formatTime(isoString: string | undefined): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  return date.toLocaleTimeString();
}

export function AgentPanel({
  status,
  progressLog,
  onStart,
  onStop,
  onClearLog,
}: AgentPanelProps) {
  // Get icon based on activity type
  const activityIcon = useMemo(() => {
    const activityType = status.activityType || "idle";
    switch (activityType) {
      case "search":
        return "🔍";
      case "read":
        return "📖";
      case "write":
        return "✏️";
      case "terminal":
        return "⚡";
      case "thinking":
        return "💭";
      case "success":
        return "✅";
      case "error":
        return "❌";
      case "stopping":
        return "🛑";
      case "starting":
      case "running":
        return "🚀";
      case "list":
        return "📁";
      case "tool":
        return "🔧";
      default:
        return status.running ? "⏳" : "💤";
    }
  }, [status.activityType, status.running]);

  return (
    <div className="rounded-xl bg-charcoal-900 border border-charcoal-700 overflow-hidden">
      <div className="px-4 py-3 border-b border-charcoal-700 flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold text-amber-400">
          Agent Status
        </h2>
        {status.running && (
          <span className="flex items-center gap-1.5 text-xs text-green-400">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
            </span>
            Live
          </span>
        )}
      </div>

      <div className="p-4 space-y-4">
        {/* Running State */}
        <div className="flex items-center gap-3">
          <div
            className={`h-3 w-3 rounded-full ${
              status.running
                ? "bg-green-500 status-glow text-green-500"
                : "bg-charcoal-600"
            }`}
          />
          <span className="font-medium text-charcoal-200">
            {status.running ? "Running" : "Stopped"}
          </span>
          {status.pid && (
            <span className="ml-auto font-mono text-xs text-charcoal-500">
              PID: {status.pid}
            </span>
          )}
        </div>

        {/* Current Task */}
        {status.currentTask && (
          <div className="rounded-lg bg-charcoal-800 p-3 border border-amber-600/30">
            <p className="text-xs text-amber-500 uppercase tracking-wide mb-1">
              Current Task
            </p>
            <p className="text-sm font-medium text-charcoal-100">
              {status.currentTask.title}
            </p>
            <p className="mt-1 font-mono text-xs text-charcoal-400">
              #{status.currentTask.id}
            </p>
          </div>
        )}

        {/* Active Task IDs */}
        {status.taskIds && status.taskIds.length > 0 && (
          <div className="rounded-lg bg-charcoal-800 p-3 border border-amber-600/30">
            <p className="text-xs text-amber-500 uppercase tracking-wide mb-1">
              Processing Tasks
            </p>
            <div className="flex flex-wrap gap-1.5">
              {status.taskIds.map((id) => (
                <span
                  key={id}
                  className="rounded bg-amber-600/20 px-2 py-0.5 font-mono text-xs text-amber-400 border border-amber-600/30"
                >
                  #{id}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Running Time */}
        {status.running && status.startedAt && (
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded bg-charcoal-800 p-2">
              <span className="text-charcoal-500">Started:</span>
              <span className="ml-1 text-charcoal-300">
                {formatTime(status.startedAt)}
              </span>
            </div>
            <div className="rounded bg-charcoal-800 p-2">
              <span className="text-charcoal-500">Duration:</span>
              <span className="ml-1 text-charcoal-300">
                {formatDuration(status.startedAt)}
              </span>
            </div>
          </div>
        )}

        {/* Live Activity - styled like the demo */}
        <div className="rounded-lg bg-charcoal-800/50 p-3 border border-charcoal-700">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-charcoal-500 uppercase tracking-wide">
              Live Activity
            </p>
            {status.running && (
              <span className="flex items-center gap-1 text-xs text-green-400">
                <span className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse" />
                live
              </span>
            )}
          </div>
          <div className="flex items-start gap-3">
            <span className="text-2xl flex-shrink-0">{activityIcon}</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-charcoal-100">
                {status.activity}
              </p>
              {status.activityDetail && (
                <p className="font-mono text-xs text-charcoal-400 truncate mt-0.5">
                  {status.activityDetail}
                </p>
              )}
            </div>
          </div>
          {status.lastUpdate && status.running && (
            <p className="mt-2 text-xs text-charcoal-500 border-t border-charcoal-700 pt-2">
              Last update: {formatTime(status.lastUpdate)}
            </p>
          )}
        </div>

        {/* Controls */}
        <div className="flex gap-2 pt-2">
          <button
            onClick={onStart}
            disabled={status.running}
            className="flex-1 rounded-lg bg-green-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Start
          </button>
          <button
            onClick={onStop}
            disabled={!status.running}
            className="flex-1 rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Stop
          </button>
        </div>
      </div>

      {/* Progress Log */}
      <ProgressLog entries={progressLog} onClear={onClearLog} />
    </div>
  );
}
