import { providerName } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { mock } from "./mock.provider";
import { openAIProvider } from "./openai.provider";

export function getProvider() {
  const name = providerName();
  if (name === "mock") return { name, provider: mock };
  if (name === "openai") return { name, provider: openAIProvider() };
  throw new AppError("CONFIGURATION_ERROR");
}
