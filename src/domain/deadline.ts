import { z } from "zod";

export const expression =
  /\b(?:today|tomorrow|in \d{1,3} days?|\d{4}-\d{2}-\d{2}|(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2},? \d{4})\b/i;

export function localDate(now: Date, timeZone: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function resolveDeadline(
  notes: string,
  evidence: string | null,
  today: string,
) {
  if (!evidence || evidence.match(expression)?.[0] !== evidence) return null;
  const match = new RegExp("\\b" + evidence + "\\b", "i").exec(notes);
  if (!match) return null;
  const before =
    notes
      .slice(0, match.index)
      .split(/[.!?;\n]/)
      .pop() ?? "";
  const after = notes.slice(match.index + evidence.length).split(/[.!?;\n]/)[0];
  if (
    /\b(?:not|maybe|possibly|instead of|or|after|from|around|approximately|if|unless|tentative)\b/i.test(
      before,
    ) ||
    /\babout\s+$/i.test(before) ||
    /^\s*,?\s*(?:or|if|unless|maybe|possibly|at the earliest)\b/i.test(after)
  )
    return null;
  const value = evidence.toLowerCase();
  if (/^\d/.test(value)) return z.iso.date().safeParse(value).data ?? null;
  if (/^(today|tomorrow|in )/.test(value)) {
    const days =
      value === "today"
        ? 0
        : value === "tomorrow"
          ? 1
          : Number(value.split(" ")[1]);
    const date = new Date(today + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }
  const [month, day, year] = value.replace(",", "").split(" ");
  const index =
    "jan feb mar apr may jun jul aug sep oct nov dec"
      .split(" ")
      .indexOf(month.slice(0, 3)) + 1;
  return (
    z.iso
      .date()
      .safeParse(
        [year, String(index).padStart(2, "0"), day.padStart(2, "0")].join("-"),
      ).data ?? null
  );
}
