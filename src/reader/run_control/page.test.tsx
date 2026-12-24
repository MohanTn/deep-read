import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api, type Doc, type Run, type RunOverview, type RunSetup } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import RunControl from "./page";
import { resumeCommand } from "./run_details/useRunDetails";

const doc: Doc = { id: "d1", title: "Runs", markdown: "# Runs", versions: [], updatedAt: "2026-12-24T10:00:00Z", template: "prd" };
const setup: RunSetup = {
  canStart: true,
  repoPath: "/code/orders",
  commands: ["npm test"],
  tickets: [
    { id: "T1", name: "Start a run" },
    { id: "T2", name: "Watch and stop" },
  ],
};
const run = (over: Partial<Run> = {}): Run => ({
  id: "r1", docId: "d1", repoPath: "/code/orders", worktree: "/home/u/.deep-read/worktrees/d1-aa", branch: "deep-read/d1", sessionId: "s-1",
  state: "finished", startedAt: new Date().toISOString(), commands: [], changedFiles: [], ...over,
});
const serve = (...answers: RunOverview[]) => {
  const list = vi.spyOn(api, "listRuns");
  answers.slice(0, -1).forEach((a) => list.mockResolvedValueOnce(a));
  return list.mockResolvedValue(answers.at(-1)!);
};
const noLines = (state: Run["state"] = "finished") => vi.spyOn(api, "runLines").mockResolvedValue({ state, lines: [] });

describe("RunControl", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("stays hidden when runs are turned off", async () => {
    const list = vi.spyOn(api, "listRuns").mockRejectedValue(new Error("not found"));
    renderWithTheme(<RunControl doc={doc} />);
    await waitFor(() => expect(list).toHaveBeenCalled());
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("disables Implement and says why", async () => {
    serve({ setup: { ...setup, canStart: false, reason: "Set the status to Approved" }, runs: [] });
    renderWithTheme(<RunControl doc={doc} />);
    const button = await screen.findByRole("button", { name: "Implement" });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription("Set the status to Approved");
  });

  it("starts the first ticket in the suggested repo and shows the run", async () => {
    const user = userEvent.setup();
    serve({ setup, runs: [] }, { setup, runs: [run({ ticket: "T1", state: "running" })] });
    vi.spyOn(api, "runLines").mockResolvedValue({ state: "running", lines: [{ n: 1, at: "", kind: "tool", text: "Edit a.ts" }] });
    const start = vi.spyOn(api, "startRun").mockResolvedValue(run({ ticket: "T1", state: "running" }));
    renderWithTheme(<RunControl doc={doc} />);
    await user.click(await screen.findByRole("button", { name: "Implement" }));
    expect(screen.getByRole("combobox", { name: "Ticket" })).toHaveValue("T1");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["T1 Start a run", "T2 Watch and stop", "Whole PRD"]);
    expect(screen.getByLabelText("Repo path")).toHaveValue("/code/orders");
    expect(screen.getByLabelText(/Allowed commands/)).toHaveValue("npm test");
    expect(screen.getByText(/Uncommitted changes in your checkout are not included/)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Allowed commands/), "\n npm run lint \n");
    await user.click(screen.getByRole("button", { name: "Start" }));
    expect(start).toHaveBeenCalledWith("d1", { repoPath: "/code/orders", updatedAt: doc.updatedAt, commands: ["npm test", "npm run lint"], ticket: "T1" });
    const dialog = await screen.findByRole("dialog", { name: "Runs" });
    expect(await within(dialog).findByText("Edit a.ts")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Stop" })).toBeEnabled();
    expect(within(dialog).getByRole("textbox", { name: "Reply to the agent" })).toBeDisabled();
  });

  it("preselects the next ticket, and shows why a start was refused", async () => {
    const user = userEvent.setup();
    serve({ setup, runs: [run({ ticket: "T1" })] });
    noLines();
    vi.spyOn(api, "startRun").mockRejectedValue(new Error("The PRD changed since you opened it."));
    renderWithTheme(<RunControl doc={doc} />);
    await user.click(await screen.findByRole("button", { name: "Implement" }));
    expect(screen.getByRole("combobox", { name: "Ticket" })).toHaveValue("T2");
    await user.click(screen.getByRole("button", { name: "Start" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The PRD changed");
    expect(screen.getByRole("button", { name: "Start" })).toBeEnabled();
  });

  it("offers only the whole PRD without a ticket plan", async () => {
    serve({ setup: { ...setup, tickets: [], repoPath: undefined }, runs: [] });
    renderWithTheme(<RunControl doc={doc} />);
    await userEvent.click(await screen.findByRole("button", { name: "Implement" }));
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Whole PRD"]);
    expect(screen.getByRole("button", { name: "Start" })).toBeDisabled();
  });

  it("suggests the repo each ticket of a multi-repo PRD names", async () => {
    const user = userEvent.setup();
    const tickets = [
      { id: "T1", name: "API", repo: "orders", repoPath: "/code/orders", commands: ["go test"] },
      { id: "T2", name: "UI", repo: "web", repoPath: "/code/web", commands: [] },
      { id: "T3", name: "App", repo: "mobile" },
    ];
    serve({ setup: { ...setup, tickets }, runs: [] });
    renderWithTheme(<RunControl doc={{ ...doc, template: "prd-multi-repo" }} />);
    await user.click(await screen.findByRole("button", { name: "Implement" }));
    expect(screen.queryByRole("option", { name: "Whole PRD" })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Allowed commands/)).toHaveValue("go test");
    await user.selectOptions(screen.getByRole("combobox", { name: "Ticket" }), "T2");
    expect(screen.getByLabelText("Repo path")).toHaveValue("/code/web");
    expect(screen.getByLabelText(/Allowed commands/)).toHaveValue("");
    await user.selectOptions(screen.getByRole("combobox", { name: "Ticket" }), "T3");
    expect(screen.getByLabelText("Repo path")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Start" })).toBeDisabled();
  });

  it("follows a run every two seconds until it ends", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    serve({ setup, runs: [run({ state: "running" })] }, { setup, runs: [run({ message: "All **done**.", changedFiles: ["server/a.ts", "b.md"] })] });
    const lines = vi
      .spyOn(api, "runLines")
      .mockResolvedValueOnce({ state: "running", lines: [{ n: 1, at: "", kind: "tool", text: "Read prd.md" }] })
      .mockResolvedValueOnce({ state: "finished", lines: [{ n: 2, at: "", kind: "text", text: "Built it" }] })
      .mockResolvedValue({ state: "finished", lines: [{ n: 1, at: "", kind: "tool", text: "Read prd.md" }, { n: 2, at: "", kind: "text", text: "Built it" }] });
    renderWithTheme(<RunControl doc={doc} />);
    await user.click(await screen.findByRole("button", { name: "Run: Running" }));
    expect(await screen.findByText("Read prd.md")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(lines).toHaveBeenNthCalledWith(2, "r1", 1);
    expect(await screen.findByRole("button", { name: "Run: Finished" })).toBeInTheDocument();
    expect(screen.getAllByText("Read prd.md")).toHaveLength(1);
    expect(screen.getByText("Built it")).toBeInTheDocument();
    expect(screen.getByText("done")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "2 changed files" })).getByText("server/a.ts")).toBeInTheDocument();
    expect(screen.getByText("/home/u/.deep-read/worktrees/d1-aa")).toBeInTheDocument();
    const count = lines.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect(lines).toHaveBeenCalledTimes(count);
  });

  it("stops a run, and continues a stopped one with a reply", async () => {
    const user = userEvent.setup();
    const running = { setup, runs: [run({ state: "running" })] };
    serve(running, { setup, runs: [run({ state: "stopped" })] }, running);
    vi.spyOn(api, "runLines").mockImplementation(async () => ({ state: "running", lines: [] }));
    const stop = vi.spyOn(api, "stopRun").mockImplementation(async () => {
      noLines("stopped");
      return run({ state: "stopped" });
    });
    const reply = vi.spyOn(api, "replyToRun").mockImplementation(async () => {
      noLines("running");
      return run({ state: "running" });
    });
    renderWithTheme(<RunControl doc={doc} />);
    await user.click(await screen.findByRole("button", { name: "Run: Running" }));
    await user.click(screen.getByRole("button", { name: "Stop" }));
    expect(stop).toHaveBeenCalledWith("r1");
    expect(await screen.findByRole("button", { name: "Run: Stopped" })).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "Reply to the agent" }), "Use option B");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(reply).toHaveBeenCalledWith("r1", "Use option B");
    expect(await screen.findByRole("button", { name: "Run: Running" })).toBeInTheDocument();
  });

  it("copies the command that continues the session, and closes on Escape", async () => {
    const user = userEvent.setup();
    serve({ setup, runs: [run()] });
    noLines();
    renderWithTheme(<RunControl doc={doc} />);
    await user.click(await screen.findByRole("button", { name: "Run: Finished" }));
    await user.click(screen.getByRole("button", { name: /Copy command/ }));
    expect(await navigator.clipboard.readText()).toBe("cd /home/u/.deep-read/worktrees/d1-aa && claude --resume s-1");
    expect(resumeCommand(run({ worktree: "/my home/it's" }))).toBe(`cd '/my home/it'\\''s' && claude --resume s-1`);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
