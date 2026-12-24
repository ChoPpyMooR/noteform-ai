import { requestSchema, maxNotes } from "@/domain/task.schema";
import { AppError } from "@/lib/errors";
import { getProvider } from "@/providers/provider-factory";
import { extract } from "@/services/task-extraction.service";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (typeof body?.notes === "string" && body.notes.length > maxNotes)
      throw new AppError("INPUT_TOO_LARGE");
    const input = requestSchema.safeParse(body);
    if (!input.success) throw new AppError("INVALID_INPUT");
    const { name, provider } = getProvider();
    const tasks = await extract(input.data, provider);
    return Response.json({
      success: true,
      data: { tasks },
      meta: { provider: name },
    });
  } catch (error) {
    return (
      error instanceof AppError ? error : new AppError("INTERNAL_ERROR")
    ).response();
  }
}
