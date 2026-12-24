// @vitest-environment jsdom
import { it, expect, vi, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import Workspace from "@/components/Workspace";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("prevents blank submissions, retains notes after failure and retries", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockRejectedValueOnce(new Error())
      .mockResolvedValueOnce(
        Response.json({
          success: true,
          data: {
            tasks: [
              { name: "Call Mia", id: "1", priority: "high", deadline: null },
            ],
          },
        }),
      ),
  );
  render(<Workspace mode="Mock" />);
  expect(
    screen
      .getByRole("button", { name: "Extract tasks" })
      .hasAttribute("disabled"),
  ).toBe(true);
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "Call Mia" },
  });
  fireEvent.click(screen.getByText("Extract tasks"));
  expect(screen.getByText("Extracting…").hasAttribute("disabled")).toBe(true);
  await screen.findByRole("alert");
  expect(screen.getByDisplayValue("Call Mia")).toBeTruthy();
  fireEvent.click(screen.getByText("Retry"));
  expect(await screen.findByText("No deadline")).toBeTruthy();
  expect(screen.getByText("high")).toBeTruthy();
});
it("loads an example and shows empty results", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ success: true, data: { tasks: [] } })),
  );
  render(<Workspace mode="Mock" />);
  fireEvent.click(screen.getByText("Try example"));
  fireEvent.click(screen.getByText("Extract tasks"));
  expect(await screen.findByText("No actionable tasks found")).toBeTruthy();
});
