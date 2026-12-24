export interface LLMProvider {
  extractTasks(notes: string, today: string): Promise<unknown>;
}
