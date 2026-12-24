import "server-only";
export function providerName() {
  return process.env.LLM_PROVIDER ?? "mock";
}
