"use client";

import { useEffect, useRef, useState } from "react";

interface ProgressLogProps {
  entries: string[];
  onClear?: () => void;
}

export function ProgressLog({ entries, onClear }: ProgressLogProps) {
  const logContainerRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);

  // Auto-scroll to bottom when new entries come in
  useEffect(() => {
    if (autoScroll && logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [entries, autoScroll]);

  // Detect if user has scrolled up (disable auto-scroll)
  const handleScroll = () => {
    if (!logContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = logContainerRef.current;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 50;
    setAutoScroll(isNearBottom);
  };

  // Colorize log entries based on content
  const getEntryClass = (entry: string) => {
    const lower = entry.toLowerCase();
    if (lower.includes("[error]") || lower.includes("error:") || lower.includes("failed")) {
      return "text-red-400 bg-red-900/20";
    }
    if (lower.includes("[stderr]")) {
      return "text-orange-400 bg-orange-900/20";
    }
    if (lower.includes("[system]") || lower.includes("[agent]")) {
      return "text-blue-400 bg-blue-900/20";
    }
    if (lower.includes("completed") || lower.includes("success") || lower.includes("✓")) {
      return "text-green-400 bg-green-900/20";
    }
    if (entry.startsWith("===")) {
      return "text-amber-400 font-bold";
    }
    return "text-charcoal-300";
  };

  return (
    <div className="border-t border-charcoal-700">
      <div className="px-4 py-2 bg-charcoal-800/50 flex items-center justify-between">
        <h3 className="text-xs text-charcoal-500 uppercase tracking-wide flex items-center gap-2">
          Progress Log
          {entries.length > 0 && (
            <span className="rounded-full bg-charcoal-700 px-2 py-0.5 text-charcoal-400">
              {entries.length}
            </span>
          )}
        </h3>
        <div className="flex items-center gap-2">
          {!autoScroll && entries.length > 0 && (
            <button
              onClick={() => {
                setAutoScroll(true);
                if (logContainerRef.current) {
                  logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
                }
              }}
              className="text-xs text-amber-400 hover:text-amber-300 transition-colors"
            >
              ↓ Jump to latest
            </button>
          )}
          {onClear && entries.length > 0 && (
            <button
              onClick={onClear}
              className="text-xs text-charcoal-500 hover:text-charcoal-300 transition-colors"
            >
              Clear
            </button>
          )}
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-xs text-charcoal-500 hover:text-charcoal-300 transition-colors"
          >
            {isExpanded ? "Collapse" : "Expand"}
          </button>
        </div>
      </div>
      <div
        ref={logContainerRef}
        onScroll={handleScroll}
        className={`overflow-y-auto transition-all duration-200 ${
          isExpanded ? "max-h-[600px]" : "max-h-[300px]"
        }`}
      >
        {entries.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-charcoal-500">
            No progress entries yet. Start the agent to see real-time output.
          </p>
        ) : (
          <div className="p-3 space-y-1 font-mono text-xs">
            {entries.map((entry, index) => (
              <div
                key={index}
                className={`rounded px-2 py-1.5 whitespace-pre-wrap break-words ${getEntryClass(entry)}`}
              >
                {entry}
              </div>
            ))}
          </div>
        )}
      </div>
      {/* Scroll indicator */}
      {!autoScroll && entries.length > 10 && (
        <div className="px-4 py-1 bg-amber-600/20 text-center">
          <span className="text-xs text-amber-400">
            Auto-scroll paused - new messages arriving
          </span>
        </div>
      )}
    </div>
  );
}
