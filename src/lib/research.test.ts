import { applyResearch, mergeClaims, parseReferences, parseResearch, researchLog, type ResearchResult } from "./research";

const A = "https://a.example/spec";
const B = "https://b.example/paper";

describe("parseResearch", () => {
  it("takes the last tagged document plus sources, claims and changes", () => {
    const reply = [
      "Checking the TCP RFC.",
      "<document>\nold draft\n</document>",
      `<document>\n# T\n\nFixed [[1]](${A})\n</document>`,
      `<sources>\n[{"n": 1, "title": "Spec", "url": "${A}", "site": "IETF"}, {"title": "no url"}]\n</sources>`,
      `<claims>\n\`\`\`json\n[{"text": "Fixed", "verdict": "contradicted", "url": "${A}", "quote": "q", "note": "n"}, {"text": "x", "verdict": "maybe"}]\n\`\`\`\n</claims>`,
      `<changes>\n- Fixed a date [[1]](${A})\n</changes>`,
    ].join("\n");
    const result = parseResearch(reply);
    expect(result?.document).toBe(`# T\n\nFixed [[1]](${A})\n`);
    expect(result?.sources).toEqual([{ n: 1, title: "Spec", url: A, site: "IETF" }]);
    expect(result?.claims).toEqual([{ text: "Fixed", verdict: "contradicted", url: A, quote: "q", note: "n" }]);
    expect(result?.changes).toBe(`- Fixed a date [[1]](${A})`);
  });

  it("returns null without a document and tolerates broken JSON", () => {
    expect(parseResearch("I could not search the web.")).toBeNull();
    expect(parseResearch("<document>\nD\n</document>\n<claims>\n[oops\n</claims>")?.claims).toEqual([]);
  });

  it("shows only the progress part as the log", () => {
    expect(researchLog("Checking X.\n\nChecking Y.\n<document>\n# T\n")).toBe("Checking X.\n\nChecking Y.");
  });
});

describe("parseReferences", () => {
  it("splits the References section from the body, keeping anything after it", () => {
    const md = `# T\n\nBody [[1]](${A})\n\n## References\n\n1. [Spec](${A}), IETF, the spec.\n\n## Appendix\n\nMore.\n`;
    const { body, refs } = parseReferences(md);
    expect(refs).toEqual([{ n: 1, title: "Spec", url: A, detail: "IETF, the spec." }]);
    expect(body).toBe(`# T\n\nBody [[1]](${A})\n\n## Appendix\n\nMore.`);
  });
});

describe("applyResearch", () => {
  const result = (document: string, sources = [{ n: 1, title: "Paper", url: B, site: "ACM" }]): ResearchResult => ({
    document,
    sources,
    claims: [],
    changes: "",
  });

  it("renumbers citations by first use and rebuilds one References list for a whole-document run", () => {
    const original = `# T\n\nOld [[1]](${A})\n\n## References\n\n1. [Spec](${A}), IETF\n`;
    const next = applyResearch(original, result(`# T\n\nNew [[1]](${B}) and old [[2]](${A})\n\n## References\n\n1. junk\n`), null);
    expect(next).toBe(`# T\n\nNew [[1]](${B}) and old [[2]](${A})\n\n## References\n\n1. [Paper](${B}), ACM\n2. [Spec](${A}), IETF\n`);
  });

  it("replaces only the scoped passage and appends new sources after existing ones", () => {
    const original = `# T\n\nFirst [[1]](${A})\n\nSecond claim.\n\n## References\n\n1. [Spec](${A}), IETF\n`;
    const next = applyResearch(original, result(`Second claim, corrected [[1]](${B}).`), { start: 2, end: 2 });
    expect(next).toBe(
      `# T\n\nFirst [[1]](${A})\n\nSecond claim, corrected [[2]](${B}).\n\n## References\n\n1. [Spec](${A}), IETF\n2. [Paper](${B}), ACM\n`,
    );
  });

  it("keeps old references nobody cites and leaves a citation-free document alone", () => {
    const original = `# T\n\nText\n\n## References\n\n1. [Spec](${A}), IETF\n`;
    expect(applyResearch(original, result("# T\n\nRewritten", []), null)).toContain(`1. [Spec](${A}), IETF`);
    expect(applyResearch("# T\n\nPlain", result("# T\n\nPlain", []), null)).toBe("# T\n\nPlain\n");
  });
});

describe("mergeClaims", () => {
  const c = (text: string, verdict: "supported" | "contradicted" = "supported") => ({ text, verdict });
  it("replaces all for whole-document runs and merges for passage runs", () => {
    expect(mergeClaims([c("a")], [c("b")], null)).toEqual([c("b")]);
    expect(mergeClaims([c("a"), c("b")], [c("b", "contradicted")], { start: 1, end: 1 })).toEqual([c("a"), c("b", "contradicted")]);
  });
  it("drops old verdicts for text inside the replaced passage", () => {
    const old = [c("TCP is reliable"), c("QUIC always runs over TCP")];
    expect(mergeClaims(old, [c("QUIC runs over UDP")], { start: 2, end: 2 }, "**QUIC** always runs over [TCP](https://x) [[1]](https://y).")).toEqual([
      c("TCP is reliable"),
      c("QUIC runs over UDP"),
    ]);
  });
});
