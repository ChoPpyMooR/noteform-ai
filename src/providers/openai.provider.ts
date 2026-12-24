import "server-only";
import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { extraction } from "@/domain/task.schema";
import { AppError } from "@/lib/errors";
import { prompt } from "./prompts/task-extraction";
import type { LLMProvider } from "./llm-provider";

export function openAIProvider(): LLMProvider {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim();
  const timeout = Number(process.env.LLM_TIMEOUT_MS ?? 30000);
  if (
    !apiKey ||
    !model ||
    !Number.isInteger(timeout) ||
    timeout < 1 ||
    timeout > 2147483647
  )
    throw new AppError("CONFIGURATION_ERROR");
  const client = new OpenAI({ apiKey, timeout, maxRetries: 0 });
  return {
    async extractTasks(notes, today) {
      try {
        const result = await client.chat.completions.create({
          model,
          messages: [
            { role: "system", content: prompt + " Today is " + today },
            { role: "user", content: notes },
          ],
          response_format: zodResponseFormat(extraction, "tasks"),
        });
        const content = result.choices[0]?.message.content;
        if (!content) throw new AppError("INVALID_LLM_OUTPUT");
        return JSON.parse(content);
      } catch (error) {
        if (error instanceof AppError) throw error;
        if (error instanceof SyntaxError)
          throw new AppError("INVALID_LLM_OUTPUT");
        if (error instanceof OpenAI.APIConnectionTimeoutError)
          throw new AppError("PROVIDER_TIMEOUT");
        if (error instanceof OpenAI.APIError) {
          if (error.status === 429) throw new AppError("RATE_LIMITED");
          if ([400, 401, 403, 404].includes(error.status ?? 0))
            throw new AppError("CONFIGURATION_ERROR");
        }
        throw new AppError("PROVIDER_UNAVAILABLE");
      }
    },
  };
}
