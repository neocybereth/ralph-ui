interface ProgressLogProps {
  entries: string[];
}

export function ProgressLog({ entries }: ProgressLogProps) {
  return (
    <div className="border-t border-charcoal-700">
      <div className="px-4 py-2 bg-charcoal-800/50">
        <h3 className="text-xs text-charcoal-500 uppercase tracking-wide">
          Progress Log
        </h3>
      </div>
      <div className="max-h-[300px] overflow-y-auto">
        {entries.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-charcoal-500">
            No progress entries yet
          </p>
        ) : (
          <div className="p-3 space-y-2 font-mono text-xs">
            {entries.map((entry, index) => (
              <div
                key={index}
                className="rounded bg-charcoal-800 p-2 text-charcoal-300 whitespace-pre-wrap break-words"
              >
                {entry}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
