import { Task } from "@/app/page";

interface TaskCardProps {
  task: Task;
}

const priorityColors: Record<string, string> = {
  p1: "bg-red-600 text-white",
  p2: "bg-yellow-600 text-black",
  p3: "bg-blue-600 text-white",
};

export function TaskCard({ task }: TaskCardProps) {
  return (
    <a
      href={task.url}
      target="_blank"
      rel="noopener noreferrer"
      className="block rounded-lg bg-charcoal-800 p-3 border border-charcoal-700 transition-all hover:border-amber-600/50 hover:bg-charcoal-750"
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
  );
}
