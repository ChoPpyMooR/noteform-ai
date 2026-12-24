import { expression } from "@/domain/deadline";
import type { LLMProvider } from "./llm-provider";

const action =
  /^(?:send|submit|email|call|buy|finish|review|schedule|book|prepare|pay|write|update|organize|organise|plan|draft|check|complete|share|contact|follow up|fix|create|order|clean|pick up|meet|read|design|renew|confirm|make|deliver|reply|remind|upload|publish|test|build|arrange|discuss|visit|return|print|bring|ask|research|run|take)\b/i;

export const mock: LLMProvider = {
  async extractTasks(notes) {
    const tasks = [];
    for (const line of new Set(
      notes.split(
        /[.!?;\n]+\s*|\s+and\s+(?=(?:send|email|call|submit|review|buy|schedule|write)\b)/i,
      ),
    )) {
      const text = line.trim().replace(/^[-*•]\s*/, "");
      const name = text.replace(
        /^(?:(?:also,?|please|urgently|urgent:?|high priority:?|low priority:?|optional:?|todo:?|i need to|we need to|remember to|remind me to|i have to|i must|it would be nice to)\s+)+/i,
        "",
      );
      if (!action.test(name)) continue;
      const dates = [...name.matchAll(new RegExp(expression, "gi"))];
      const date =
        dates.length === 1 &&
        !/\b(?:or|maybe|possibly|not|after|from|around|if)\b/i.test(name)
          ? dates[0]
          : undefined;
      const deadlineText =
        date && date.index + date[0].length === name.length ? date[0] : null;
      const title = deadlineText
        ? name
            .slice(0, date?.index)
            .replace(/\s+(by|on|due|due by)\s*$/i, "")
            .trim()
        : name;
      const priority = /\b(low priority|optional|non-urgent|nice to)\b/i.test(
        text,
      )
        ? "low"
        : /\b(high priority|urgent|urgently|asap|critical|today|tomorrow)\b/i.test(
              text,
            )
          ? "high"
          : "medium";
      tasks.push({
        name: title[0].toUpperCase() + title.slice(1),
        priority,
        deadlineText,
      });
    }
    return { tasks };
  },
};
