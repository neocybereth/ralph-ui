"use client";

import { useState } from "react";
import { Task } from "@/app/page";
import { TaskCard } from "./TaskCard";

type Status = "ready" | "active" | "review" | "done";

interface KanbanColumnProps {
  title: string;
  status: Status;
  color: string;
  tasks: Task[];
  isLoading: boolean;
  selectable?: boolean;
  selectedTaskIds?: Set<number>;
  onTaskSelect?: (taskId: number, selected: boolean) => void;
  onTaskDrop?: (taskId: number, newStatus: Status) => void;
}

export function KanbanColumn({ 
  title, 
  status,
  color, 
  tasks, 
  isLoading,
  selectable,
  selectedTaskIds,
  onTaskSelect,
  onTaskDrop,
}: KanbanColumnProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  
  const selectedCount = selectable && selectedTaskIds 
    ? tasks.filter(t => selectedTaskIds.has(t.id)).length 
    : 0;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    // Only set to false if we're leaving the column, not entering a child
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    try {
      const data = JSON.parse(e.dataTransfer.getData("application/json"));
      const { taskId, currentStatus } = data;
      
      if (currentStatus !== status && onTaskDrop) {
        onTaskDrop(taskId, status);
      }
    } catch {
      console.error("Failed to parse drag data");
    }
  };

  return (
    <div 
      className={`flex flex-col rounded-xl bg-charcoal-900 border transition-all ${
        isDragOver 
          ? "border-amber-500 ring-2 ring-amber-500/30" 
          : "border-charcoal-700"
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className={`flex items-center gap-2 rounded-t-xl px-4 py-3 ${color}`}>
        <h2 className="font-medium text-white">{title}</h2>
        {selectable && selectedCount > 0 && (
          <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-medium text-charcoal-900">
            {selectedCount} selected
          </span>
        )}
        <span className="ml-auto rounded-full bg-black/20 px-2 py-0.5 text-sm text-white/80">
          {tasks.length}
        </span>
      </div>

      <div className={`flex-1 p-3 space-y-3 min-h-[200px] max-h-[calc(100vh-300px)] overflow-y-auto stagger-fade-in ${
        isDragOver ? "bg-amber-500/5" : ""
      }`}>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
          </div>
        ) : tasks.length === 0 ? (
          <p className={`text-center py-8 text-sm ${isDragOver ? "text-amber-400" : "text-charcoal-500"}`}>
            {isDragOver ? "Drop here" : "No tasks"}
          </p>
        ) : (
          tasks.map((task) => (
            <TaskCard 
              key={task.id} 
              task={task}
              selectable={selectable}
              selected={selectedTaskIds?.has(task.id)}
              onSelect={onTaskSelect}
            />
          ))
        )}
      </div>
    </div>
  );
}
