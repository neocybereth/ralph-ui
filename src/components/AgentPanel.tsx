import { AgentStatus } from "@/app/page";
import { ProgressLog } from "./ProgressLog";

interface AgentPanelProps {
  status: AgentStatus;
  progressLog: string[];
  onStart: () => void;
  onStop: () => void;
}

export function AgentPanel({ status, progressLog, onStart, onStop }: AgentPanelProps) {
  return (
    <div className="rounded-xl bg-charcoal-900 border border-charcoal-700 overflow-hidden">
      <div className="px-4 py-3 border-b border-charcoal-700">
        <h2 className="font-display text-lg font-semibold text-amber-400">
          Agent Status
        </h2>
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

        {/* Activity */}
        <div>
          <p className="text-xs text-charcoal-500 uppercase tracking-wide mb-1">
            Activity
          </p>
          <p className="font-mono text-sm text-charcoal-300">{status.activity}</p>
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
      <ProgressLog entries={progressLog} />
    </div>
  );
}
