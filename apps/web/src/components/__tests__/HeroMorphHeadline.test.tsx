import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { HeroMorphHeadline } from "../HeroMorphHeadline";
import { HERO_HEADLINE_TEXT, STORY_ASSETS } from "../../scrollStory/storyData";
import { computeScalingTokens } from "../../scrollStory/storyMath";

function mockMatchMedia(reducedMotion: boolean) {
  const listeners = new Set<() => void>();
  let matches = reducedMotion;

  const mq = {
    get matches() {
      return matches;
    },
    media: "(prefers-reduced-motion: reduce)",
    onchange: null,
    addEventListener: vi.fn((event: string, cb: () => void) => {
      if (event === "change") listeners.add(cb);
    }),
    removeEventListener: vi.fn((event: string, cb: () => void) => {
      if (event === "change") listeners.delete(cb);
    }),
    addListener: vi.fn((cb: () => void) => {
      listeners.add(cb);
    }),
    removeListener: vi.fn((cb: () => void) => {
      listeners.delete(cb);
    }),
    dispatchEvent: vi.fn(),
  };

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => {
      if (query.includes("prefers-reduced-motion")) {
        return mq;
      }
      return {
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      };
    }),
  });

  return {
    setReducedMotion(next: boolean) {
      matches = next;
      for (const cb of listeners) cb();
    },
  };
}

describe("HeroMorphHeadline", () => {
  const desktopTokens = computeScalingTokens(1440, 900);

  beforeEach(() => {
    vi.clearAllMocks();
    mockMatchMedia(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders semantic h1 with 13 hero-char spans, 7 crispEdges 9x9 PixelIcons, and paper plane sprite", () => {
    render(<HeroMorphHeadline tokens={desktopTokens} />);

    const headline = screen.getByRole("heading", { level: 1, name: HERO_HEADLINE_TEXT });
    expect(headline).toHaveAttribute("data-testid", "hero-headline");
    expect(headline).toHaveClass("hero-morph-h1");
    expect(headline).toHaveAttribute("aria-label", HERO_HEADLINE_TEXT);

    const charSpans = headline.querySelectorAll(".hero-char");
    expect(charSpans).toHaveLength(13);
    expect(Array.from(charSpans).map((el) => el.textContent).join("")).toBe(HERO_HEADLINE_TEXT);

    const iconsLayer = headline.querySelector(".hero-icons-layer");
    expect(iconsLayer).not.toBeNull();
    const iconSlots = iconsLayer!.querySelectorAll(".hero-icon-slot");
    expect(iconSlots).toHaveLength(7);

    const pixelSvgs = iconsLayer!.querySelectorAll('svg[shape-rendering="crispEdges"]');
    expect(pixelSvgs).toHaveLength(7);
    for (const svg of pixelSvgs) {
      expect(svg).toHaveAttribute("viewBox", "0 0 9 9");
      expect(svg).toHaveAttribute("aria-hidden", "true");
    }

    const plane = screen.getByTestId("paper-plane-sprite");
    expect(plane.parentElement).toBe(document.body);
    expect(plane).toHaveClass("paper-plane-sprite", "hero-morph-plane");
    expect(plane).toHaveAttribute("aria-hidden", "true");
    expect(plane.style.backgroundImage).toContain(STORY_ASSETS.stickerPlane);
  });

  it("lands the portaled paper plane at the measured h1 center Y when rect.height > 0 and falls back in jsdom when rect.height === 0", () => {
    const runToLanding = (mockRect?: Partial<DOMRect>) => {
      let nowMs = 1000;
      const rafQueue: FrameRequestCallback[] = [];
      vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
        rafQueue.push(cb);
        return rafQueue.length;
      });
      vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

      const { unmount } = render(<HeroMorphHeadline tokens={desktopTokens} />);
      const headline = screen.getByTestId("hero-headline");
      if (mockRect) {
        vi.spyOn(headline, "getBoundingClientRect").mockReturnValue({
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          width: 0,
          height: 0,
          x: 0,
          y: 0,
          toJSON: () => ({}),
          ...mockRect,
        } as DOMRect);
      }

      // 1 frame (16.67ms) + 25 * 50ms + 1 * 20ms = 1.2867s (in [1.27s, 1.33s] landing window)
      act(() => {
        for (let i = 0; i < 26; i++) {
          nowMs += 50;
          rafQueue.shift()?.(nowMs);
        }
        nowMs += 20;
        rafQueue.shift()?.(nowMs);
      });

      const plane = screen.getByTestId("paper-plane-sprite");
      expect(plane.parentElement).toBe(document.body);
      const transform = plane.style.transform;
      unmount();
      vi.restoreAllMocks();
      mockMatchMedia(false);
      return transform;
    };

    const parsePlaneY = (transform: string): number => {
      const match = transform.match(/translate3d\([^,]+,\s*([-\d.]+)px,\s*0(?:px)?\)/);
      expect(match).not.toBeNull();
      return Number(match![1]);
    };

    // Measured rect.height > 0 -> lands at top + height / 2 (64 + 48/2 = 88px)
    const measuredTransform = runToLanding({ top: 64, height: 48, bottom: 112, width: 340 });
    expect(parsePlaneY(measuredTransform)).toBe(88);

    // Fallback when rect.height === 0 (jsdom default) -> Math.max(108, 900 * 0.155) = 139.5px
    const fallbackTransform = runToLanding();
    expect(parsePlaneY(fallbackTransform)).toBe(139.5);
  });

  it("animates plane flight, icon pop-in, and monotonic squash-and-wipe morph across frames and stops RAF at 5.6s", () => {
    let nowMs = 1000;
    const rafQueue: FrameRequestCallback[] = [];
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    const stepFrames = (count: number, dtMs = 50) => {
      act(() => {
        for (let i = 0; i < count; i++) {
          nowMs += dtMs;
          const cb = rafQueue.shift();
          if (cb) cb(nowMs);
        }
      });
    };

    render(<HeroMorphHeadline tokens={desktopTokens} />);

    const headline = screen.getByTestId("hero-headline");
    const plane = screen.getByTestId("paper-plane-sprite");
    const getChars = () => Array.from(headline.querySelectorAll<HTMLElement>(".hero-char"));
    const getSlots = () => Array.from(headline.querySelectorAll<HTMLElement>(".hero-icon-slot"));

    // t = 0: plane hidden, letters unrevealed, icons unpopped
    expect(plane.style.opacity).toBe("0");
    expect(getChars()[0].style.opacity).toBe("0");
    expect(getSlots()[0].style.opacity).toBe("0");

    // Advance to ~0.82s (17 frames * 50ms -> first frame 16.67ms + 16*50ms = 0.817s): plane mid-flight
    stepFrames(17, 50);
    expect(Number(plane.style.opacity)).toBe(1);
    expect(plane.style.transform).toContain("translate3d(");
    expect(plane.style.transform).toContain("rotate(");

    // Advance to ~1.62s (+16 frames): plane landed and faded, all 7 icons popped in
    stepFrames(16, 50);
    expect(Number(plane.style.opacity)).toBe(0);
    expect(Number(getSlots()[0].style.opacity)).toBeGreaterThan(0.9);
    expect(getChars()[0].style.opacity).toBe("0");

    // Advance to ~2.82s (+24 frames): mid-morph, first letters revealed while some icons still remain
    stepFrames(24, 50);
    expect(getChars()[0].style.opacity).toBe("1");
    expect(getChars()[0].style.display).toBe("inline-block");
    expect(getChars()[12].style.opacity).toBe("0");

    const parseRightInsetPct = (clipPath: string): number => {
      const match = clipPath.match(/^inset\(0(?:px)?\s+([\d.]+)%\s+0(?:px)?\s+0(?:px)?\)$/);
      expect(match).not.toBeNull();
      return Number(match![1]);
    };

    // Advance to ~4.567s (+35 frames): final morph step starts -> icon 6 is squashing and 'y' has NOT snapped to 0% inset yet
    stepFrames(35, 50);
    expect(getSlots()[6].style.transform).toContain("scale(");
    expect(getSlots()[6].style.transform).toContain("rotate(-");
    expect(Number(getSlots()[6].style.opacity)).toBe(1);
    expect(parseRightInsetPct(getChars()[12].style.clipPath)).toBe(100);

    // Advance to ~4.667s (+2 frames): 'y' is actively mid-wipe (0 < right inset < 100) while icon 6 finishes squashing
    stepFrames(2, 50);
    expect(getChars()[12].style.opacity).toBe("1");
    const midWipeRightInset = parseRightInsetPct(getChars()[12].style.clipPath);
    expect(midWipeRightInset).toBeGreaterThan(0);
    expect(midWipeRightInset).toBeLessThan(100);

    // Advance past 5.6s (+30 frames -> > 6.1s attempted): morph 100% done and RAF stopped!
    stepFrames(30, 50);
    for (const ch of getChars()) {
      expect(ch.style.opacity).toBe("1");
      expect(ch.style.display).toBe("inline-block");
      expect(parseRightInsetPct(ch.style.clipPath)).toBe(0);
    }
    for (const slot of getSlots()) {
      expect(slot.style.opacity).toBe("0");
      expect(slot.style.width).toBe("0px");
    }
    expect(Number(plane.style.opacity)).toBe(0);

    // Zero CPU after completion: no more pending RAF callbacks scheduled
    const totalCallsAtEnd = rafSpy.mock.calls.length;
    expect(rafQueue).toHaveLength(0);
    stepFrames(5, 50);
    expect(rafSpy.mock.calls.length).toBe(totalCallsAtEnd);
  });

  it("jumps immediately to 100% revealed headline with zero RAF calls under prefers-reduced-motion: reduce", () => {
    mockMatchMedia(true);
    const rafSpy = vi.spyOn(window, "requestAnimationFrame");

    render(<HeroMorphHeadline tokens={desktopTokens} />);

    const headline = screen.getByTestId("hero-headline");
    const chars = Array.from(headline.querySelectorAll<HTMLElement>(".hero-char"));
    const slots = Array.from(headline.querySelectorAll<HTMLElement>(".hero-icon-slot"));
    const plane = screen.getByTestId("paper-plane-sprite");

    expect(chars).toHaveLength(13);
    for (const ch of chars) {
      expect(ch.style.opacity).toBe("1");
      expect(ch.style.display).toBe("inline-block");
    }
    for (const slot of slots) {
      expect(slot.style.opacity).toBe("0");
      expect(slot.style.width).toBe("0px");
    }
    expect(plane.style.opacity).toBe("0");
    expect(rafSpy).not.toHaveBeenCalled();
  });

  it("responds to prefers-reduced-motion media query change mid-intro and supports omitted tokens prop", () => {
    const controller = mockMatchMedia(false);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    render(<HeroMorphHeadline />);

    const headline = screen.getByTestId("hero-headline");
    expect(headline.querySelectorAll<HTMLElement>(".hero-char")[0].style.opacity).toBe("0");

    act(() => {
      controller.setReducedMotion(true);
    });

    for (const ch of Array.from(headline.querySelectorAll<HTMLElement>(".hero-char"))) {
      expect(ch.style.opacity).toBe("1");
    }
    expect(screen.getByTestId("paper-plane-sprite").style.opacity).toBe("0");
  });
});
