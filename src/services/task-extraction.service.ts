import "server-only";
import { extraction, publicTasks, type Notes } from "@/domain/task.schema";
import { localDate, resolveDeadline } from "@/domain/deadline";
import { AppError } from "@/lib/errors";
import type { LLMProvider } from "@/providers/llm-provider";

export async function extract(
  { notes, timezone }: Notes,
  provider: LLMProvider,
  now = new Date(),
) {
  const today = localDate(now, timezone);
  const result = extraction.safeParse(
    await provider.extractTasks(notes, today),
  );
  if (!result.success) throw new AppError("INVALID_LLM_OUTPUT");
  const tasks = publicTasks.safeParse(
    result.data.tasks.map(({ deadlineText, ...task }) => ({
      ...task,
      id: crypto.randomUUID(),
      deadline: resolveDeadline(notes, deadlineText, today),
    })),
  );
  if (!tasks.success) throw new AppError("INVALID_LLM_OUTPUT");
  return tasks.data;
}
