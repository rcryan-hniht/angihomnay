import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ScrollStorySection } from "../ScrollStorySection";
import {
  CAN_THO_STORY_CARDS,
  HERO_HEADLINE_TEXT,
  STORY_ASSETS,
} from "../../scrollStory/storyData";
import { computeScalingTokens } from "../../scrollStory/storyMath";

describe("ScrollStorySection", () => {
  const desktopTokens = computeScalingTokens(1440, 900);

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("pointer: fine"),
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders #story container with 13 hero character spans, 7 crispEdges 9x9 PixelIcons, and paper plane sprite", () => {
    const { container } = render(<ScrollStorySection tokens={desktopTokens} />);

    const story = screen.getByTestId("scroll-story-section");
    expect(story).toHaveAttribute("id", "story");
    expect(story).toHaveClass("story-section");

    const headline = screen.getByTestId("hero-headline");
    expect(headline).toHaveAttribute("role", "heading");
    expect(headline).toHaveAttribute("aria-level", "2");
    expect(headline).toHaveAttribute("aria-label", HERO_HEADLINE_TEXT);

    const charSpans = headline.querySelectorAll(".hero-char");
    expect(charSpans).toHaveLength(13);
    expect(Array.from(charSpans).map((el) => el.textContent).join("")).toBe(HERO_HEADLINE_TEXT);

    const iconsLayer = headline.querySelector(".hero-icons-layer");
    expect(iconsLayer).not.toBeNull();
    const pixelSvgs = iconsLayer!.querySelectorAll('svg[shape-rendering="crispEdges"]');
    expect(pixelSvgs).toHaveLength(7);
    for (const svg of pixelSvgs) {
      expect(svg).toHaveAttribute("viewBox", "0 0 9 9");
      expect(svg).toHaveAttribute("aria-hidden", "true");
    }

    const plane = screen.getByTestId("paper-plane-sprite");
    expect(plane).toHaveClass("paper-plane-sprite");
    expect(plane.style.backgroundImage).toContain(STORY_ASSETS.stickerPlane);

    expect(container.querySelector(".pinned-stage")).not.toBeNull();
  });

  it("renders Process Block with inline sailboat chip, Cần Thơ subline, and CTA calling onOpenWorkspace('roll')", async () => {
    const user = userEvent.setup();
    const onOpenWorkspace = vi.fn();

    render(
      <ScrollStorySection
        tokens={desktopTokens}
        initialScrollProgress={0.12}
        onOpenWorkspace={onOpenWorkspace}
      />,
    );

    const processBlock = screen.getByTestId("process-block");
    expect(processBlock).toHaveTextContent(/Từ\s*quán\s*hẻm/);
    expect(processBlock).toHaveTextContent(/đến\s*bàn\s*roll/);
    expect(processBlock).toHaveTextContent(/lọc\s*chuẩn\s*ba\s*ngày\s*không\s*trùng/);
    expect(processBlock).toHaveTextContent(
      "Cào dữ liệu Google Maps Cần Thơ · Lưu giá thực tế & note cá nhân · Khóa 72 giờ sau khi chốt.",
    );

    const chip = screen.getByTestId("process-chip");
    expect(chip).toHaveClass("process-chip");
    expect(chip.style.backgroundImage).toContain(STORY_ASSETS.gridCChip);
    expect(chip.style.backgroundPosition).toBe("100% 0%");

    const ctaBtn = screen.getByRole("button", { name: "Mở Bàn Gacha 6 Thẻ" });
    await user.click(ctaBtn);
    expect(onOpenWorkspace).toHaveBeenCalledWith("roll");
  });

  it("renders all 12 Cần Thơ cards with quadrant art, rarity dot, district, rating, and price; clicking invokes onOpenWorkspace('roll')", async () => {
    const user = userEvent.setup();
    const onOpenWorkspace = vi.fn();

    render(
      <ScrollStorySection
        tokens={desktopTokens}
        initialScrollProgress={0.48}
        onOpenWorkspace={onOpenWorkspace}
      />,
    );

    const cardsLayer = screen.getByTestId("story-cards-layer");
    const cardEls = cardsLayer.querySelectorAll(".story-card");
    expect(cardEls).toHaveLength(12);

    const firstCard = cardEls[0] as HTMLElement;
    const lastCard = cardEls[11] as HTMLElement;
    expect(firstCard).toHaveTextContent("Vịt Nấu Chao Thành Giao");
    expect(firstCard).toHaveTextContent("Ninh Kiều");
    expect(firstCard).toHaveTextContent("85.000đ");
    expect(firstCard).toHaveTextContent("4.8");
    expect(firstCard.style.backgroundImage).toContain(STORY_ASSETS.gridB);
    expect(firstCard.style.backgroundPosition).toBe("100% 100%");
    expect(firstCard.style.getPropertyValue("--rarity-dot")).toBe(CAN_THO_STORY_CARDS[0].rarityHex);

    expect(lastCard).toHaveTextContent("Cơm Gà Huỳnh Nhựt");
    expect(lastCard).toHaveTextContent("35.000đ");
    expect(lastCard).toHaveTextContent("4.6");
    expect(lastCard.style.backgroundImage).toContain(STORY_ASSETS.gridC);
    expect(lastCard.style.backgroundPosition).toBe("100% 100%");

    await user.click(firstCard);
    expect(onOpenWorkspace).toHaveBeenCalledWith("roll");
  });

  it("renders Sky Panel with sky plate, muted looping cloud video, floating 3D camera, Vietnamese copy, and blackout layer", () => {
    const { container } = render(
      <ScrollStorySection tokens={desktopTokens} initialScrollProgress={0.78} />,
    );

    const skyPanel = screen.getByTestId("sky-panel");
    const skyPlate = container.querySelector(".sky-plate") as HTMLElement;
    expect(skyPlate).not.toBeNull();
    expect(skyPlate.style.backgroundImage).toContain(STORY_ASSETS.skyPlate);

    const skyVideo = screen.getByTestId("sky-video") as HTMLVideoElement;
    expect(skyVideo.tagName).toBe("VIDEO");
    expect(skyVideo).toHaveAttribute("src", STORY_ASSETS.skyVideo);
    expect(skyVideo.muted).toBe(true);
    expect(skyVideo).toHaveAttribute("loop");
    expect(skyVideo).toHaveAttribute("playsinline");

    const skyCamera = screen.getByTestId("sky-camera");
    expect(skyCamera.style.backgroundImage).toContain(STORY_ASSETS.camera);

    expect(skyPanel).toHaveTextContent(/Không\s*chỉ\s*chọn\s*đại/);
    expect(skyPanel).toHaveTextContent(/Món\s*ngon\s*đúng\s*gu\s*&\s*giá\s*thật/);

    expect(screen.getByTestId("blackout-layer")).toHaveClass("blackout-layer");
  });

  it("respects prefers-reduced-motion: reduce by jumping to formed headline and pausing video safely", () => {
    const pauseSpy = vi
      .spyOn(HTMLMediaElement.prototype, "pause")
      .mockImplementation(() => {});
    const playSpy = vi
      .spyOn(HTMLMediaElement.prototype, "play")
      .mockImplementation(() => Promise.resolve());

    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    render(<ScrollStorySection tokens={desktopTokens} initialScrollProgress={0} />);

    const headline = screen.getByTestId("hero-headline");
    const chars = headline.querySelectorAll(".hero-char");
    for (const ch of chars) {
      expect((ch as HTMLElement).style.opacity).toBe("1");
    }

    expect(playSpy).not.toHaveBeenCalled();
    expect(pauseSpy).toHaveBeenCalled();
  });

  it("updates process-block opacity, card poses, and blackout opacity on native window scroll under prefers-reduced-motion: reduce", async () => {
    vi.useFakeTimers();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    Object.defineProperty(window, "scrollY", {
      writable: true,
      configurable: true,
      value: 0,
    });

    render(<ScrollStorySection tokens={desktopTokens} initialScrollProgress={0} />);

    const storyEl = screen.getByTestId("scroll-story-section");
    const totalHeight = 16 * desktopTokens.H; // 14400px (1600vh at 900px)
    Object.defineProperty(storyEl, "offsetHeight", {
      configurable: true,
      value: totalHeight,
    });
    vi.spyOn(storyEl, "getBoundingClientRect").mockImplementation(
      () =>
        ({
          top: -window.scrollY,
          bottom: totalHeight - window.scrollY,
          left: 0,
          right: desktopTokens.W,
          width: desktopTokens.W,
          height: totalHeight,
          x: 0,
          y: -window.scrollY,
          toJSON: () => ({}),
        }) as DOMRect,
    );

    const processBlock = screen.getByTestId("process-block");
    const card0 = screen
      .getByTestId("story-cards-layer")
      .querySelector('[data-card-index="0"]') as HTMLElement;
    const blackout = screen.getByTestId("blackout-layer");

    expect(processBlock.style.opacity).toBe("0");
    expect(blackout.style.opacity).toBe("0");
    const initialTransform = card0.style.transform;

    // Scroll to p = 0.12 (process block visible, cards scattered)
    const scrollable = totalHeight - desktopTokens.H;
    window.scrollY = scrollable * 0.12;
    act(() => {
      window.dispatchEvent(new Event("scroll"));
      vi.advanceTimersByTime(32);
    });

    expect(processBlock.style.opacity).toBe("1");
    expect(card0.style.transform).not.toBe(initialTransform);

    // Scroll to p = 0.96 (camera lens zoom & blackout > 0)
    window.scrollY = scrollable * 0.96;
    act(() => {
      window.dispatchEvent(new Event("scroll"));
      vi.advanceTimersByTime(32);
    });

    expect(Number(blackout.style.opacity)).toBeGreaterThan(0);
    vi.useRealTimers();
  });

  it("reaches skyGateProgress = 1 on 120Hz ticks (revealing sky words) and returns cleanly to 0 (hiding sky-panel) on scroll-back", () => {
    let nowMs = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => nowMs);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});

    const rafCallbacks: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    const stepFrames = (count: number, dtMs = 8.33) => {
      act(() => {
        for (let i = 0; i < count; i++) {
          nowMs += dtMs;
          const cb = rafCallbacks.pop();
          if (cb) {
            cb(nowMs);
          }
        }
      });
    };

    Object.defineProperty(window, "scrollY", {
      writable: true,
      configurable: true,
      value: 0,
    });

    const { container } = render(
      <ScrollStorySection tokens={desktopTokens} initialScrollProgress={0.72} />,
    );

    const storyEl = screen.getByTestId("scroll-story-section");
    const totalHeight = 16 * desktopTokens.H;
    const scrollable = totalHeight - desktopTokens.H;
    Object.defineProperty(storyEl, "offsetHeight", {
      configurable: true,
      value: totalHeight,
    });
    vi.spyOn(storyEl, "getBoundingClientRect").mockImplementation(
      () =>
        ({
          top: -window.scrollY,
          bottom: totalHeight - window.scrollY,
          left: 0,
          right: desktopTokens.W,
          width: desktopTokens.W,
          height: totalHeight,
          x: 0,
          y: -window.scrollY,
          toJSON: () => ({}),
        }) as DOMRect,
    );

    // Scroll to p = 0.8 (sky portal opens all the way to 1 and reveals sky words on 120Hz ticks)
    nowMs += 400;
    window.scrollY = scrollable * 0.8;
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    stepFrames(180, 8.33);

    const skyPanel = screen.getByTestId("sky-panel");
    expect(skyPanel.style.opacity).toBe("1");
    const firstSkyWord = container.querySelector(".sky-words-tl .sky-word") as HTMLElement;
    expect(Number(firstSkyWord.style.opacity)).toBeGreaterThan(0.95);

    // Scroll back to p = 0.1 -> skyGateProgress snaps cleanly to 0 and hides .sky-panel
    nowMs += 400;
    window.scrollY = scrollable * 0.1;
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    stepFrames(230, 8.33);

    expect(skyPanel.style.opacity).toBe("0");

    // Process block word 11 ("trùng") finishes revealing completely by 1.85s
    const processWords = container.querySelectorAll(".process-headline .process-word");
    const lastProcessWord = processWords[processWords.length - 1] as HTMLElement;
    expect(Number(lastProcessWord.style.opacity)).toBeCloseTo(1, 2);
  });
});
