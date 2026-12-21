import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithTheme } from "../../test-utils";
import EvidenceCard from "./page";

describe("EvidenceCard", () => {
  it("shows a claim verdict with its source, quote and note", () => {
    renderWithTheme(
      <EvidenceCard
        evidence={{ verdict: "contradicted", url: "https://www.rfc-editor.org/rfc/rfc9293", title: "RFC 9293", quote: "obsoletes RFC 793", note: "The old RFC was replaced." }}
        top={0}
        left={0}
        onClose={vi.fn()}
      />,
    );
    const card = screen.getByRole("dialog", { name: "Evidence" });
    expect(card).toHaveTextContent("Corrected");
    expect(screen.getByRole("link", { name: "RFC 9293" })).toHaveAttribute("target", "_blank");
    expect(card).toHaveTextContent("www.rfc-editor.org");
    expect(card).toHaveTextContent("obsoletes RFC 793");
    expect(card).toHaveTextContent("The old RFC was replaced.");
  });

  it("shows a citation number and says when a claim has no source", () => {
    const { unmount } = renderWithTheme(
      <EvidenceCard evidence={{ number: 2, url: "https://a.example", title: "A", site: "Example" }} top={0} left={0} onClose={vi.fn()} />,
    );
    expect(screen.getByRole("dialog")).toHaveTextContent("[2]");
    expect(screen.getByRole("dialog")).toHaveTextContent("Example");
    unmount();
    renderWithTheme(<EvidenceCard evidence={{ verdict: "unresolved" }} top={0} left={0} onClose={vi.fn()} />);
    expect(screen.getByRole("dialog")).toHaveTextContent("No reliable source found.");
  });

  it("closes from its button", async () => {
    const onClose = vi.fn();
    renderWithTheme(<EvidenceCard evidence={{ verdict: "supported" }} top={0} left={0} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });
});
