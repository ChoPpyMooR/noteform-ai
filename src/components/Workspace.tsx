"use client";
import { useState } from "react";
import { maxNotes, type Task } from "@/domain/task.schema";
import TaskList from "./TaskList";

const sample =
  "Send the launch brief to Mia by tomorrow.\nReview the homepage copy in 3 days.\nThe planning meeting went well.\nOptional: Organize the design files.";
export default function Workspace({ mode }: { mode: string }) {
  const [notes, setNotes] = useState("");
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function edit(value: string) {
    setNotes(value);
    setError("");
    setTasks(null);
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!notes.trim() || busy) return;
    setBusy(true);
    setError("");
    setTasks(null);
    try {
      const response = await fetch("/api/tasks/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success)
        setError(result.error?.message || "Extraction failed. Try again.");
      else setTasks(result.data.tasks);
    } catch {
      setError(
        "Could not reach the assistant. Check your connection and retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-[1160px] px-5 sm:px-10">
      <header className="flex items-center justify-between py-7">
        <strong className="flex items-center gap-2 text-xl tracking-tight">
          <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
            <rect width="34" height="34" rx="10" fill="#414bd9" />
            <path
              d="M8 16l6 6 12-13M17 26l9-9"
              stroke="white"
              fill="none"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
          Noteform
        </strong>
        <span className="mode">{mode} mode</span>
      </header>
      <section className="pt-8 pb-9 sm:pt-14">
        <h1>
          From notes to <em>tasks.</em>
        </h1>
        <p className="mt-3 text-[17px]">
          Turn rough notes into a clear list of actions, priorities and
          deadlines.
        </p>
      </section>
      <div className="grid gap-5 md:grid-cols-2">
        <form className="panel flex flex-col" onSubmit={submit}>
          <div className="bar">
            <h2>
              <label htmlFor="notes">Your notes</label>
            </h2>
            <button
              type="button"
              disabled={busy}
              onClick={() => edit(notes ? "" : sample)}
            >
              {notes ? "Clear" : "Try example"}
            </button>
          </div>
          <textarea
            id="notes"
            disabled={busy}
            maxLength={maxNotes}
            value={notes}
            onChange={(e) => edit(e.target.value)}
            placeholder={
              "Paste meeting notes, reminders or ideas here…\n\nFor example, “Send the project brief tomorrow and call Sam.”"
            }
          />
          <small className="self-end my-3">
            {notes.length.toLocaleString("en-US")} / 10,000
          </small>
          {error && (
            <div role="alert" className="mb-3 text-sm text-red-700">
              {error}
            </div>
          )}
          <button className="primary" disabled={busy || !notes.trim()}>
            {busy ? "Extracting…" : error ? "Retry" : "Extract tasks"}{" "}
            <span aria-hidden="true">→</span>
          </button>
        </form>
        <TaskList tasks={tasks} busy={busy} />
      </div>
      <p className="py-6 text-center text-sm">
        {mode === "Mock"
          ? "Mock mode uses simple English rules. Notes stay on this server."
          : mode === "OpenAI"
            ? "Notes are sent to OpenAI for extraction."
            : "Check the provider setting."}{" "}
        Results disappear on refresh.
      </p>
    </main>
  );
}
