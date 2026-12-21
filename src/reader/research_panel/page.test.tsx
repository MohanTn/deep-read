import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api } from "../../lib/api";
import { renderWithTheme } from "../../test-utils";
import ResearchPanel from "./page";

const reply = [
  "Checking the RFC number.",
  "<document>\n# TCP\n\nDefined in RFC 9293 [[1]](https://www.rfc-editor.org/rfc/rfc9293)\n\n## References\n\n1. [RFC 9293](https://www.rfc-editor.org/rfc/rfc9293), IETF, the current TCP spec.\n</document>",
  "<changes>\n- RFC 793 is obsoleted, cite RFC 9293 [[1]](https://www.rfc-editor.org/rfc/rfc9293)\n</changes>",
].join("\n");

describe("ResearchPanel", () => {
  afterEach(() => vi.restoreAllMocks());

  it("runs research on the document, shows the log, corrections and cited preview, and accepts it", async () => {
    const ask = vi.spyOn(api, "ask").mockImplementation(async (_body, onText) => {
      onText(reply);
      return reply;
    });
    const onAccept = vi.fn();
    const user = userEvent.setup();
    renderWithTheme(<ResearchPanel document={"# TCP\n\nDefined in RFC 793."} onAccept={onAccept} onClose={vi.fn()} />);

    expect(ask.mock.calls[0][0]).toEqual({ mode: "research", document: "# TCP\n\nDefined in RFC 793." });
    expect(await screen.findByText("RFC 793 is obsoleted, cite RFC 9293", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("Checking the RFC number.")).toBeInTheDocument();
    const preview = screen.getByRole("region", { name: "Researched document" });
    expect(preview).toHaveTextContent("References");
    expect(screen.getAllByRole("link", { name: "[1]" })[0]).toHaveAttribute("href", "https://www.rfc-editor.org/rfc/rfc9293");

    await user.click(screen.getByRole("button", { name: "Accept corrections" }));
    expect(onAccept.mock.calls[0][0].document).toContain("## References");
  });

  it("fact-checks only the given passage", async () => {
    const ask = vi.spyOn(api, "ask").mockImplementation(() => new Promise(() => {}));
    renderWithTheme(<ResearchPanel document={"# T\n\nA.\n\nB."} passage="B." onAccept={vi.fn()} onClose={vi.fn()} />);
    expect(ask.mock.calls[0][0]).toEqual({ mode: "research", document: "# T\n\nA.\n\nB.", passage: "B." });
    expect(screen.getByRole("dialog", { name: "Fact-check passage" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Checking this passage" })).toHaveTextContent("B.");
  });

  it("reports when the agent returns no document", async () => {
    vi.spyOn(api, "ask").mockResolvedValue("Sorry, no web access.");
    renderWithTheme(<ResearchPanel document="x" onAccept={vi.fn()} onClose={vi.fn()} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("without returning a corrected document");
    expect(screen.queryByRole("button", { name: "Accept corrections" })).toBeNull();
  });

  it("can be stopped while running", async () => {
    vi.spyOn(api, "ask").mockImplementation(() => new Promise(() => {}));
    const user = userEvent.setup();
    renderWithTheme(<ResearchPanel document="x" onAccept={vi.fn()} onClose={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Stop" }));
    expect(screen.getByText("Research stopped.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });
});
