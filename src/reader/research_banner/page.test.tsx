import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import ResearchBanner from "./page";

const reply = [
  "Checking the RFC number",
  "<document>\n# Doc\n\nFixed [[1]](https://a.example).\n</document>",
  '<sources>\n[{"n": 1, "title": "A", "url": "https://a.example"}]\n</sources>',
  '<claims>\n[{"text": "Fixed", "verdict": "contradicted"}, {"text": "Other", "verdict": "unresolved"}]\n</claims>',
  "<changes>\n- Fixed the RFC number\n</changes>",
].join("\n");

function setup() {
  const props = { onAccept: vi.fn(), onClose: vi.fn() };
  renderWithTheme(
    <ResearchBanner document="# Doc" {...props}>
      <p>The page</p>
    </ResearchBanner>,
  );
  return props;
}

describe("ResearchBanner", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows progress while it runs and stops on request", async () => {
    vi.spyOn(api, "ask").mockImplementation((_b, onText, signal) => {
      onText("Checking the RFC number\n");
      return new Promise((_r, reject) => signal?.addEventListener("abort", () => reject(new Error("aborted"))));
    });
    const props = setup();
    expect(await screen.findByText(/Checking the RFC number/)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Deep research running.");
    expect(screen.getByText("The page")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(screen.getByRole("status")).toHaveTextContent("Research stopped.");
    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(props.onClose).toHaveBeenCalled();
  });

  it("summarises the result, reviews the changes in place of the page and accepts", async () => {
    vi.spyOn(api, "ask").mockResolvedValue(reply);
    const props = setup();
    const user = userEvent.setup();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Deep research finished. 1 correction, 1 unresolved claim, 1 source."));

    await user.click(screen.getByRole("button", { name: "Review changes" }));
    expect(screen.queryByText("The page")).toBeNull();
    expect(screen.getByText("Fixed the RFC number")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to document" }));
    expect(screen.getByText("The page")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Accept" }));
    expect(props.onAccept).toHaveBeenCalledWith(expect.objectContaining({ changes: "- Fixed the RFC number" }));
  });

  it("reports a failed run", async () => {
    vi.spyOn(api, "ask").mockRejectedValue(new Error("no web tools"));
    setup();
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Research failed: no web tools"));
  });
});
