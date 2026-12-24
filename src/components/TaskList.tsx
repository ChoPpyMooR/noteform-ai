import type { Task } from "@/domain/task.schema";

function Illustration() {
  return (
    <svg width="164" height="128" viewBox="0 0 164 128" aria-hidden="true">
      <ellipse cx="82" cy="111" rx="56" ry="6" fill="#e1e3fa" />
      <rect
        x="43"
        y="19"
        width="74"
        height="85"
        rx="9"
        fill="#b9c0ff"
        transform="rotate(-13 80 61)"
      />
      <g transform="rotate(8 85 60)">
        <rect
          x="51"
          y="14"
          width="73"
          height="92"
          rx="9"
          stroke="#5259c6"
          strokeWidth="2"
          fill="white"
        />
        {[36, 59, 82].map((y) => (
          <g key={y} transform={`translate(64 ${y})`}>
            <rect
              y="-5"
              width="11"
              height="11"
              rx="3"
              fill={y === 82 ? "white" : "#535ce4"}
              stroke="#535ce4"
            />
            {y !== 82 && (
              <path
                d="M2 0l3 3 5-6"
                fill="none"
                stroke="white"
                strokeWidth="1.6"
              />
            )}
            <path
              d="M20 0h26"
              stroke="#b5baf5"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </g>
        ))}
      </g>
      <path
        d="M136 6q0 13 13 13-13 0-13 13 0-13-13-13 13 0 13-13M24 64q0 9 9 9-9 0-9 9 0-9-9-9 9 0 9-9"
        fill="#ec9738"
      />
    </svg>
  );
}
export default function TaskList({
  tasks,
  busy,
}: {
  tasks: Task[] | null;
  busy: boolean;
}) {
  return (
    <section className="panel flex flex-col" aria-live="polite">
      <div className="bar">
        <h2>
          Extracted tasks <span className="count">{tasks?.length ?? 0}</span>
        </h2>
      </div>
      {tasks?.length ? (
        <ul>
          {tasks.map((task) => (
            <li key={task.id}>
              <strong>{task.name}</strong>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className={task.priority}>{task.priority}</span>
                <small>
                  {task.deadline
                    ? "Due " +
                      new Date(task.deadline).toLocaleDateString("en-US", {
                        dateStyle: "medium",
                        timeZone: "UTC",
                      })
                    : "No deadline"}
                </small>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center text-center pb-6">
          <Illustration />
          <h3 className="mt-3 mb-1 font-semibold">
            {busy
              ? "Reading your notes…"
              : tasks
                ? "No actionable tasks found"
                : "Your tasks will appear here"}
          </h3>
          <p className="text-sm">
            {busy
              ? "Looking for actions and deadlines."
              : tasks
                ? "Try a direct action like “Call Sam tomorrow.”"
                : "Add notes on the left or try the example."}
          </p>
        </div>
      )}
    </section>
  );
}
