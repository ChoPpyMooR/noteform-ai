import { z } from "zod";

export const maxNotes = 10000;
export const requestSchema = z.strictObject({
  notes: z.string().trim().min(1).max(maxNotes),
  timezone: z
    .string()
    .min(1)
    .max(100)
    .refine((zone) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: zone });
        return !/^[+-]/.test(zone);
      } catch {
        return false;
      }
    })
    .default("UTC"),
});

const fields = {
  name: z.string().trim().min(1).max(300),
  priority: z.enum(["high", "medium", "low"]),
};
export const extraction = z.strictObject({
  tasks: z
    .array(
      z.strictObject({ ...fields, deadlineText: z.string().min(1).nullable() }),
    )
    .max(50),
});
export const publicTasks = z
  .array(
    z.strictObject({
      ...fields,
      id: z.uuid(),
      deadline: z.iso.date().nullable(),
    }),
  )
  .max(50);
export type Task = z.infer<typeof publicTasks>[number];
export type Notes = z.infer<typeof requestSchema>;
