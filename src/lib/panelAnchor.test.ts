import { anchorTop, canAnchor, lostEdge, MIN_COLUMN, overlaps, PANEL_GAP, PANEL_WIDTH, revealDelta } from "./panelAnchor";

describe("panel anchor geometry", () => {
  const room = MIN_COLUMN + PANEL_WIDTH + PANEL_GAP;

  it("anchors only with room beside the column and a measurable passage", () => {
    expect(canAnchor(room, 40)).toBe(true);
    expect(canAnchor(room - 1, 40)).toBe(false);
    expect(canAnchor(1600, 0)).toBe(false);
  });

  it("puts the panel level with the passage, measured from the top of the page", () => {
    expect(anchorTop({ top: 420, bottom: 460 }, { top: -600, bottom: 900 })).toBe(1020);
    expect(anchorTop({ top: 40, bottom: 60 }, { top: 52, bottom: 900 })).toBe(0);
  });

  it("names the edge the passage left by", () => {
    const view = { top: 50, bottom: 650 };
    expect(lostEdge({ top: 0, bottom: 50 }, view)).toBe("top");
    expect(lostEdge({ top: 650, bottom: 700 }, view)).toBe("bottom");
    expect(lostEdge({ top: 0, bottom: 51 }, view)).toBeNull();
  });

  it("scrolls only when the passage or the panel beside it would be off screen", () => {
    expect(revealDelta(100, 220, 600)).toBe(0);
    // Too low for the panel: the passage moves up to a quarter of the way down.
    expect(revealDelta(500, 220, 600)).toBe(350);
    expect(revealDelta(-300, 220, 600)).toBe(-450);
    // A panel taller than three quarters of the window moves the passage higher.
    expect(revealDelta(500, 560, 600)).toBe(468);
  });

  it("detects intersecting boxes and ignores touching ones", () => {
    const passage = { top: 0, bottom: 100, left: 0, right: 400 };
    expect(overlaps(passage, { top: 0, bottom: 100, left: 416, right: 736 })).toBe(false);
    expect(overlaps(passage, { top: 50, bottom: 150, left: 390, right: 700 })).toBe(true);
  });
});
