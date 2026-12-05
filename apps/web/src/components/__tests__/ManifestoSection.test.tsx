import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ManifestoSection } from "../ManifestoSection";
import { computeScalingTokens } from "../../scrollStory/storyMath";

describe("ManifestoSection", () => {
  const desktopTokens = computeScalingTokens(1440, 900);

  beforeEach(() => {
    window.scrollY = 0;
  });

  it("renders #manifesto section (950vh), sticky stage, horizontal track, intro block, and all 8 pastel stickers", () => {
    const { container } = render(<ManifestoSection tokens={desktopTokens} />);

    const section = screen.getByTestId("manifesto-section");
    expect(section.tagName.toLowerCase()).toBe("section");
    expect(section).toHaveAttribute("id", "manifesto");
    expect(section).toHaveClass("manifesto-section");

    const stage = container.querySelector(".manifesto-stage");
    expect(stage).not.toBeNull();

    const track = screen.getByTestId("manifesto-track");
    expect(track).toHaveClass("manifesto-track");

    // Intro block
    const intro = container.querySelector(".manifesto-intro");
    expect(intro).not.toBeNull();
    expect(intro?.textContent).toContain("Giải cứu");
    expect(intro?.textContent).toContain("câu hỏi");
    expect(intro?.textContent).toContain("hôm nay");
    expect(intro?.textContent).toContain("ăn gì.");

    // 3 small tilted intro stickers + 5 track stickers
    const expectedStickers = [
      "cần thơ food gacha",
      "không trùng món 3 ngày",
      "ninh kiều · cái răng",
      "6 thẻ 3D",
      "bóc giấy & tia sáng",
      "mongodb",
      "giá tự nhập",
      "note cá nhân",
    ];
    for (const label of expectedStickers) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }

    // Intro stickers scale offsets against --mfs to avoid overlap
    const introSticker1 = screen.getByText("cần thơ food gacha");
    const introSticker2 = screen.getByText("không trùng món 3 ngày");
    const introSticker3 = screen.getByText("ninh kiều · cái răng");
    expect(introSticker1.getAttribute("style")).toContain("calc(var(--mfs, 56px) * -0.68)");
    expect(introSticker2.getAttribute("style")).toContain("calc(var(--mfs, 56px) * 2.45)");
    expect(introSticker3.getAttribute("style")).toContain("calc(var(--mfs, 56px) * -0.72)");

    // Sticker stack with ink dot on "6 thẻ 3D"
    const stack = container.querySelector(".manifesto-sticker-stack");
    expect(stack).not.toBeNull();
    expect(container.querySelector(".sticker-dot")).not.toBeNull();
  });

  it("renders 3D sprite trinkets (2 conch shells, 2 pearls, 1 glossy Gacha capsule) and 2 four-point sparkle SVGs", () => {
    const { container } = render(<ManifestoSection tokens={desktopTokens} />);

    const conch1 = screen.getByTestId("trinket-conch-1");
    const pearl1 = screen.getByTestId("trinket-pearl-1");
    const conch2 = screen.getByTestId("trinket-conch-2");
    const pearl2 = screen.getByTestId("trinket-pearl-2");
    const capsule = screen.getByTestId("trinket-capsule");

    for (const trinket of [conch1, pearl1, conch2, pearl2, capsule]) {
      expect(trinket).toHaveClass("manifesto-trinket");
      expect(trinket.getAttribute("style") ?? "").toContain("images.higgs.ai");
    }

    const sparkles = container.querySelectorAll('svg[viewBox="0 0 20 20"]');
    expect(sparkles.length).toBe(2);
    sparkles.forEach((svg) => {
      expect(svg).toHaveAttribute("aria-hidden", "true");
      const path = svg.querySelector("path");
      expect(path).toHaveAttribute("fill", "#F4E3D3");
      expect(path?.getAttribute("d")).toContain("M10 0c.8 5.6 3.6 8.6 10 10");
    });
  });

  it("renders the full Vietnamese editorial manifesto sentence and translates the track horizontally on scroll", () => {
    const { container } = render(<ManifestoSection tokens={desktopTokens} />);

    const track = screen.getByTestId("manifesto-track");
    const fullText = track.textContent ?? "";

    const requiredPhrases = [
      "Rút",
      "lật",
      "món ngon.",
      "Từ",
      "Google Maps",
      "về",
      "kho",
      "kèm",
      "sổ",
      "để",
      "mỗi",
      "bữa",
      "sáng,",
      "trưa,",
      "tối",
      "hay",
      "ăn",
      "đêm",
      "đều",
      "nhanh,",
      "vui,",
      "và",
      "đúng vị.",
    ];
    for (const phrase of requiredPhrases) {
      expect(fullText).toContain(phrase);
    }

    expect(container.querySelector(".manifesto-spacer")).not.toBeNull();

    // At initial scroll (mp = 0), xStart = W * 0.06 = 86.4px
    expect(track.getAttribute("style") ?? "").toContain("translate3d(86.4px, -50%, 0");

    // Simulate scrolling halfway through the manifesto section
    const section = screen.getByTestId("manifesto-section");
    Object.defineProperty(section, "offsetHeight", { value: 8550, configurable: true });
    section.getBoundingClientRect = () =>
      ({
        top: -3825,
        bottom: 4725,
        left: 0,
        right: 1440,
        width: 1440,
        height: 8550,
        x: 0,
        y: -3825,
        toJSON: () => ({}),
      }) as DOMRect;
    window.scrollY = 3825;
    fireEvent.scroll(window);

    const updatedStyle = track.getAttribute("style") ?? "";
    expect(updatedStyle).not.toContain("translate3d(86.4px, -50%, 0");
    expect(updatedStyle).toContain("translate3d(-");
  });
});
