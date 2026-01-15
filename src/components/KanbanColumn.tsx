import { Task } from "@/app/page";
import { TaskCard } from "./TaskCard";

interface KanbanColumnProps {
  title: string;
  color: string;
  tasks: Task[];
  isLoading: boolean;
}

export function KanbanColumn({ title, color, tasks, isLoading }: KanbanColumnProps) {
  return (
    <div className="flex flex-col rounded-xl bg-charcoal-900 border border-charcoal-700">
      <div className={`flex items-center gap-2 rounded-t-xl px-4 py-3 ${color}`}>
        <h2 className="font-medium text-white">{title}</h2>
        <span className="ml-auto rounded-full bg-black/20 px-2 py-0.5 text-sm text-white/80">
          {tasks.length}
        </span>
      </div>

      <div className="flex-1 p-3 space-y-3 min-h-[200px] max-h-[calc(100vh-300px)] overflow-y-auto stagger-fade-in">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
          </div>
        ) : tasks.length === 0 ? (
          <p className="text-center py-8 text-charcoal-500 text-sm">
            No tasks
          </p>
        ) : (
          tasks.map((task) => (
            <TaskCard key={task.id} task={task} />
          ))
        )}
      </div>
    </div>
  );
}
