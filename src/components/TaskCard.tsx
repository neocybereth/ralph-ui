import { Task } from "@/app/page";

interface TaskCardProps {
  task: Task;
  selectable?: boolean;
  selected?: boolean;
  onSelect?: (taskId: number, selected: boolean) => void;
  draggable?: boolean;
}

const priorityColors: Record<string, string> = {
  p1: "bg-red-600 text-white",
  p2: "bg-yellow-600 text-black",
  p3: "bg-blue-600 text-white",
};

export function TaskCard({ task, selectable, selected, onSelect, draggable = true }: TaskCardProps) {
  const handleCheckboxClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onSelect?.(task.id, !selected);
  };

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData("application/json", JSON.stringify({ taskId: task.id, currentStatus: task.status }));
    e.dataTransfer.effectAllowed = "move";
  };

  // Use PR URL for review tasks if available
  const linkUrl = (task.status === "review" && task.prUrl) ? task.prUrl : task.url;
  const isPR = task.status === "review" && task.prUrl;

  return (
    <div 
      draggable={draggable}
      onDragStart={handleDragStart}
      className={`relative rounded-lg bg-charcoal-800 p-3 border transition-all hover:border-amber-600/50 hover:bg-charcoal-750 cursor-grab active:cursor-grabbing ${
        selected ? "border-amber-500 ring-1 ring-amber-500/50" : "border-charcoal-700"
      }`}>
      {selectable && (
        <button
          onClick={handleCheckboxClick}
          className={`absolute -left-1 -top-1 h-5 w-5 rounded border-2 flex items-center justify-center transition-all ${
            selected
              ? "bg-amber-500 border-amber-500 text-charcoal-900"
              : "bg-charcoal-800 border-charcoal-500 hover:border-amber-400"
          }`}
        >
          {selected && (
            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          )}
        </button>
      )}
      <a
        href={linkUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="block"
      >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-medium text-charcoal-100 text-sm leading-tight">
          {task.title}
        </h3>
        {task.priority && (
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-medium uppercase ${priorityColors[task.priority]}`}
          >
            {task.priority}
          </span>
        )}
      </div>

      {task.body && (
        <p className="mt-2 text-xs text-charcoal-400 line-clamp-2">
          {task.body}
        </p>
      )}

      <div className="mt-3 flex items-center gap-2">
        <span className="font-mono text-xs text-charcoal-500">#{task.id}</span>
        {isPR && (
          <span className="flex items-center gap-1 rounded bg-blue-600/20 border border-blue-500/30 px-1.5 py-0.5 text-xs text-blue-400">
            <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 16 16">
              <path d="M1.5 3.25a2.25 2.25 0 1 1 3 2.122v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.25 2.25 0 0 1 1.5 3.25Zm5.677-.177L9.573.677A.25.25 0 0 1 10 .854V2.5h1A2.5 2.5 0 0 1 13.5 5v5.628a2.251 2.251 0 1 1-1.5 0V5a1 1 0 0 0-1-1h-1v1.646a.25.25 0 0 1-.427.177L7.177 3.427a.25.25 0 0 1 0-.354ZM3.75 2.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm0 9.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm8.25.75a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Z"/>
            </svg>
            PR
          </span>
        )}
        {task.labels
          .filter((l) => !["active", "review", "done", "p1", "p2", "p3"].includes(l))
          .slice(0, 2)
          .map((label) => (
            <span
              key={label}
              className="rounded bg-charcoal-700 px-1.5 py-0.5 text-xs text-charcoal-300"
            >
              {label}
            </span>
          ))}
      </div>
      </a>
    </div>
  );
}
