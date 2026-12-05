import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { ChromeHeartsCardBack, ChromeHeartsCardBackDefs } from "../ChromeHeartsCardBack";

describe("ChromeHeartsCardBack (Density 3 · Obsidian Black Center · No JOKER Text)", () => {
  it("renders SVG defs for 3-lobed #ch-arm-north, 4-arm #ch-motif-full, and 16x16 staggered #ch-grid-dense-3", () => {
    const { container } = render(
      <div>
        <ChromeHeartsCardBackDefs />
        <ChromeHeartsCardBack slot={1} className="custom-back" />
      </div>,
    );

    const defsSvg = container.querySelector("svg.ch-svg-defs");
    expect(defsSvg).not.toBeNull();
    expect(defsSvg?.getAttribute("aria-hidden")).toBe("true");

    const armNorth = container.querySelector("#ch-arm-north");
    expect(armNorth).not.toBeNull();
    const armPaths = armNorth?.querySelectorAll("path") ?? [];
    expect(armPaths).toHaveLength(3);
    expect(armPaths[0]?.getAttribute("d")).toContain("L 0,-46.2");
    expect(armPaths[1]?.getAttribute("d")).toContain("-20.4,-40.2");
    expect(armPaths[2]?.getAttribute("d")).toContain("20.4,-40.2");

    const motifFull = container.querySelector("#ch-motif-full");
    expect(motifFull).not.toBeNull();
    const centerCircle = motifFull?.querySelector("circle");
    expect(centerCircle?.getAttribute("r")).toBe("10.2");
    const motifUses = motifFull?.querySelectorAll("use") ?? [];
    expect(motifUses).toHaveLength(4);

    const pattern = container.querySelector("pattern#ch-grid-dense-3");
    expect(pattern).not.toBeNull();
    expect(pattern?.getAttribute("width")).toBe("16");
    expect(pattern?.getAttribute("height")).toBe("16");
    expect(pattern?.getAttribute("patternUnits")).toBe("userSpaceOnUse");

    const patternFlowers = pattern?.querySelectorAll("g") ?? [];
    expect(patternFlowers).toHaveLength(5);
    const transforms = Array.from(patternFlowers).map((g) => g.getAttribute("transform"));
    expect(transforms).toEqual([
      "translate(8, 8) scale(0.118)",
      "translate(0, 0) scale(0.118)",
      "translate(16, 0) scale(0.118)",
      "translate(0, 16) scale(0.118)",
      "translate(16, 16) scale(0.118)",
    ]);
    for (const g of Array.from(patternFlowers)) {
      expect(g.getAttribute("fill")).toBe("#FCFBF9");
      expect(g.getAttribute("stroke")).toBe("#84868E");
      expect(g.getAttribute("stroke-width")).toBe("4.0");
    }
  });

  it("renders porcelain base, 7px inset lattice rect, and Obsidian Black (#18191C) center flower with zero JOKER text", () => {
    const { container, getByTestId } = render(<ChromeHeartsCardBack slot={3} className="extra-cls" />);

    const cardSvg = getByTestId("ch-card-back-3");
    expect(cardSvg.tagName.toLowerCase()).toBe("svg");
    expect(cardSvg.getAttribute("viewBox")).toBe("0 0 160 224");
    expect(cardSvg.getAttribute("aria-hidden")).toBe("true");
    expect(cardSvg.classList.contains("ch-card-back-svg")).toBe(true);
    expect(cardSvg.classList.contains("extra-cls")).toBe(true);

    const rects = cardSvg.querySelectorAll("rect");
    expect(rects).toHaveLength(2);
    expect(rects[0]?.getAttribute("fill")).toBe("#FCFBF9");
    expect(rects[0]?.getAttribute("width")).toBe("160");
    expect(rects[0]?.getAttribute("height")).toBe("224");
    expect(rects[0]?.getAttribute("rx")).toBe("12");

    expect(rects[1]?.getAttribute("x")).toBe("7");
    expect(rects[1]?.getAttribute("y")).toBe("7");
    expect(rects[1]?.getAttribute("width")).toBe("146");
    expect(rects[1]?.getAttribute("height")).toBe("210");
    expect(rects[1]?.getAttribute("rx")).toBe("7");
    expect(rects[1]?.getAttribute("fill")).toBe("url(#ch-grid-dense-3)");

    const medallion = cardSvg.querySelector("g.ch-center-medallion");
    expect(medallion).not.toBeNull();
    expect(medallion?.getAttribute("transform")).toBe("translate(80, 112) scale(0.92)");

    const medallionUses = medallion?.querySelectorAll("use") ?? [];
    expect(medallionUses).toHaveLength(2);
    expect(medallionUses[0]?.getAttribute("stroke")).toBe("#FCFBF9");
    expect(medallionUses[0]?.getAttribute("stroke-width")).toBe("4.8");
    expect(medallionUses[1]?.getAttribute("fill")).toBe("#18191C");

    expect(container.textContent).not.toMatch(/joker/i);
    expect(container.innerHTML).not.toMatch(/joker/i);
  });

  it("defaults data-testid to ch-card-back when slot prop is omitted and handles slot={0}", () => {
    const { getByTestId, rerender } = render(<ChromeHeartsCardBack />);
    expect(getByTestId("ch-card-back")).toBeInTheDocument();

    rerender(<ChromeHeartsCardBack slot={0} />);
    expect(getByTestId("ch-card-back-0")).toBeInTheDocument();
  });
});
