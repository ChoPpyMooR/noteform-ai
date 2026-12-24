import { describe, it, expect, vi, afterEach } from "vitest";
import { resolveDeadline, localDate } from "@/domain/deadline";
import { extract } from "@/services/task-extraction.service";
import { POST } from "@/app/api/tasks/extract/route";
import { mock } from "@/providers/mock.provider";
import { AppError } from "@/lib/errors";

const today = "2026-12-30";
describe("dates", () => {
  it.each([
    ["today", today],
    ["tomorrow", "2026-12-31"],
    ["in 3 days", "2027-01-02"],
    ["December 31, 2026", "2026-12-31"],
    ["2028-02-29", "2028-02-29"],
    ["2026-02-29", null],
    ["February 31, 2027", null],
    ["next week", null],
    ["soon", null],
  ])("%s", (date, expected) =>
    expect(resolveDeadline("Call by " + date, date, today)).toBe(expected),
  );
  it("uses the supplied timezone", () => {
    expect(localDate(new Date("2026-12-29T18:00Z"), "Asia/Shanghai")).toBe(
      today,
    );
  });
  it("discards invented dates", async () => {
    const tasks = await extract(
      { notes: "Call Jo", timezone: "UTC" },
      {
        async extractTasks() {
          return {
            tasks: [
              { name: "Call Jo", priority: "medium", deadlineText: "tomorrow" },
            ],
          };
        },
      },
    );
    expect(tasks[0].deadline).toBeNull();
  });
});
const task = { name: "Call Jo", priority: "high", deadlineText: null };
it.each([
  {},
  null,
  { tasks: [{ ...task, name: " " }] },
  { tasks: [{ ...task, priority: "red" }] },
  { tasks: [{ ...task, extra: true }] },
  { tasks: Array(51).fill(task) },
])("rejects malformed output %#", async (raw) => {
  await expect(
    extract(
      { notes: "Call Jo", timezone: "UTC" },
      { extractTasks: async () => raw },
    ),
  ).rejects.toMatchObject({ code: "INVALID_LLM_OUTPUT" });
});
function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/tasks/extract", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
describe("API", () => {
  it("defaults to offline extraction", async () => {
    vi.stubEnv("LLM_PROVIDER", undefined);
    const result = await post({
      notes:
        "Email Jo by 2027-01-01. Optional: Buy milk. The meeting went well.",
    });
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({
      meta: { provider: "mock" },
      data: {
        tasks: [
          { name: "Email Jo", deadline: "2027-01-01" },
          { name: "Buy milk", priority: "low", deadline: null },
        ],
      },
    });
  });
  it("handles observations", async () => {
    vi.stubEnv("LLM_PROVIDER", "mock");
    expect(await (await post({ notes: "All done." })).json()).toMatchObject({
      data: { tasks: [] },
    });
  });
  it.each([
    [{ notes: " " }, 400],
    [{ notes: "x", timezone: "bad" }, 400],
    [{ notes: "x".repeat(10001) }, 413],
  ])("validates request %#", async (body, status) => {
    expect((await post(body)).status).toBe(status);
  });
  it.each(["openai", "unknown"])(
    "handles configuration failure for %s",
    async (name) => {
      vi.stubEnv("LLM_PROVIDER", name);
      vi.stubEnv("OPENAI_API_KEY", "");
      expect((await post({ notes: "Call Jo" })).status).toBe(500);
    },
  );
  it.each([
    ["PROVIDER_TIMEOUT", 504],
    ["PROVIDER_UNAVAILABLE", 503],
    ["RATE_LIMITED", 429],
  ] as const)("maps %s", async (code, status) => {
    vi.stubEnv("LLM_PROVIDER", "mock");
    vi.spyOn(mock, "extractTasks").mockRejectedValue(new AppError(code));
    expect((await post({ notes: "Call Jo" })).status).toBe(status);
  });
  it("sends a structured request and rejects invalid model data", async () => {
    vi.stubEnv("LLM_PROVIDER", "openai");
    vi.stubEnv("OPENAI_API_KEY", "test-secret");
    vi.stubEnv("OPENAI_MODEL", "test");
    const fetch = vi.fn(async () =>
      Response.json({
        choices: [{ message: { content: '{"tasks":"oops"}' } }],
      }),
    );
    vi.stubGlobal("fetch", fetch);
    const result = await post({ notes: "Call Jo" });
    expect(fetch).toHaveBeenCalledOnce();
    expect(result.status).toBe(502);
    expect(await result.text()).not.toContain("test-secret");
  });
});

it.each([
  "Call Jo tomorrow or next week",
  "Maybe call Jo tomorrow",
  "Do not call Jo tomorrow",
])("rejects uncertain dates for %s", (notes) => {
  expect(resolveDeadline(notes, "tomorrow", today)).toBeNull();
});
it("handles an empty or malformed JSON body", async () => {
  const result = await POST(
    new Request("http://localhost", { method: "POST", body: "{" }),
  );
  expect(result.status).toBe(400);
});
it("keeps dates null for urgent tasks without a date", async () => {
  const tasks = await extract(
    { notes: "Urgently email Sarah about the budget.", timezone: "UTC" },
    mock,
  );
  expect(tasks).toMatchObject([{ priority: "high", deadline: null }]);
});

describe("deadline evidence in extracted tasks", () => {
  const now = new Date("2026-12-29T18:00Z");
  const timezone = "Asia/Shanghai";

  it.each([
    ["in 3 days", "2027-01-02"],
    ["3 days", null],
    [null, null],
    ["2027-01-02", null],
  ])("validates provider evidence %s", async (deadlineText, deadline) => {
    const notes = "We also agreed to review the customer feedback in 3 days.";
    const [result] = await extract(
      { notes, timezone },
      { extractTasks: async () => ({ tasks: [{ ...task, deadlineText }] }) },
      now,
    );
    expect(result.deadline).toBe(deadline);
    expect(result).not.toHaveProperty("deadlineText");
  });

  it("resolves each meeting task independently in the local time zone", async () => {
    const notes = "Finish the budget report by tomorrow. Review feedback in 3 days. Update docs.";
    const tasks = [
      { name: "Budget", priority: "high", deadlineText: "tomorrow" },
      { name: "Feedback", priority: "medium", deadlineText: "in 3 days" },
      { name: "Docs", priority: "low", deadlineText: null },
    ];
    const results = await extract(
      { notes, timezone },
      { extractTasks: async () => ({ tasks }) },
      now,
    );
    expect(results).toMatchObject([
      { name: "Budget", priority: "high", deadline: "2026-12-31" },
      { name: "Feedback", priority: "medium", deadline: "2027-01-02" },
      { name: "Docs", priority: "low", deadline: null },
    ]);
  });
});
