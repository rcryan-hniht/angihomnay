import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  CAN_THO_STORY_CARDS,
  CROP_BOXES,
  HERO_HEADLINE_TEXT,
  PIXEL_ICONS,
  STORY_ASSETS,
  computeGridCellStyle,
  computeSpriteCropStyle,
} from "../scrollStory/storyData";
import {
  areCardsSettled,
  clamp,
  computeCameraAndSkyState,
  computeMorphState,
  computeScalingTokens,
  computeTargetCardPose,
  easeOutCubic,
  evaluatePlaneFlight,
  lerp,
  stepCardInertia,
  type CardPose,
  type ScalingTokens,
} from "../scrollStory/storyMath";
import { PixelIcon } from "./PixelIcon";

export interface ScrollStorySectionProps {
  tokens?: ScalingTokens;
  initialScrollProgress?: number;
  onOpenWorkspace?: (tab?: "roll" | "places" | "history") => void;
  onDarkNavChange?: (dark: boolean) => void;
}

// Rise start times (s) for hero cards 0..5 -> order: 5, 2, 0, 1, 3, 4
const HERO_CARD_RISE_STARTS: readonly number[] = [0.63, 0.7, 0.6, 0.8, 0.86, 0.53];
const HERO_CHARS = Array.from(HERO_HEADLINE_TEXT);

function easeBackOut(t: number, overshoot = 1.15): number {
  const c = clamp(t, 0, 1);
  const f = c - 1;
  return 1 + (overshoot + 1) * f * f * f + overshoot * f * f;
}

function getInitialReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return Boolean(window.matchMedia("(prefers-reduced-motion: reduce)")?.matches);
}

function getViewportTokens(): ScalingTokens {
  if (typeof window === "undefined") {
    return computeScalingTokens(1440, 900);
  }
  return computeScalingTokens(window.innerWidth, window.innerHeight);
}

interface StoryFrameState {
  p: number;
  elapsedSec: number;
  skyGateProgress: number;
  processRevealSec: number;
  skyWordsRevealSec: number;
  cardPoses: CardPose[];
}

function buildInitialPoses(p: number, tokens: ScalingTokens): CardPose[] {
  return CAN_THO_STORY_CARDS.map((_, i) => computeTargetCardPose(i, p, tokens));
}

export function ScrollStorySection({
  tokens: externalTokens,
  initialScrollProgress = 0,
  onOpenWorkspace,
  onDarkNavChange,
}: ScrollStorySectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onDarkNavChangeRef = useRef(onDarkNavChange);
  onDarkNavChangeRef.current = onDarkNavChange;

  const [measuredTokens, setMeasuredTokens] = useState<ScalingTokens>(getViewportTokens);
  const tokens = externalTokens ?? measuredTokens;

  const [reducedMotion, setReducedMotion] = useState<boolean>(getInitialReducedMotion);

  const clampedInitialP = clamp(initialScrollProgress, 0, 1);
  const initialSkyGate =
    clampedInitialP >= 0.62 ? clamp((clampedInitialP - 0.62) / (0.74 - 0.62), 0, 1) : 0;

  const [frame, setFrame] = useState<StoryFrameState>(() => ({
    p: clampedInitialP,
    elapsedSec: reducedMotion ? 6 : 0,
    skyGateProgress: initialSkyGate,
    processRevealSec: reducedMotion || clampedInitialP > 0.078 ? 2 : 0,
    skyWordsRevealSec: initialSkyGate >= 0.99 ? 2 : 0,
    cardPoses: buildInitialPoses(clampedInitialP, tokens),
  }));

  const stateRef = useRef({
    p: clampedInitialP,
    lastRenderedP: clampedInitialP,
    lastReducedMotion: reducedMotion,
    elapsedSec: reducedMotion ? 6 : 0,
    skyGateProgress: initialSkyGate,
    processRevealSec: reducedMotion || clampedInitialP > 0.078 ? 2 : 0,
    skyWordsRevealSec: initialSkyGate >= 0.99 ? 2 : 0,
    cardPoses: buildInitialPoses(clampedInitialP, tokens),
    sy: 0,
    ty: 0,
    lastWheelMs: -Infinity,
    hasScrolled: clampedInitialP > 0,
    hasScrolledAway: clampedInitialP > 0.01,
    lastDarkNav: clampedInitialP > 0.985,
  });

  useEffect(() => {
    if (externalTokens) return;
    const handleResize = () => {
      setMeasuredTokens(getViewportTokens());
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [externalTokens]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!mq) return;

    const update = () => setReducedMotion(Boolean(mq.matches));
    update();

    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", update);
      return () => mq.removeEventListener("change", update);
    }
    if (typeof mq.addListener === "function") {
      mq.addListener(update);
      return () => mq.removeListener(update);
    }
    return undefined;
  }, []);

  useEffect(() => {
    const refState = stateRef.current;
    if (typeof window === "undefined") return;

    const computeScrollProgress = (scrollY: number): number => {
      const el = sectionRef.current;
      if (!el) return refState.p;
      const rect = el.getBoundingClientRect();
      const currentWindowScroll = window.scrollY || window.pageYOffset || 0;
      const storyTop = currentWindowScroll + rect.top;
      const totalScrollable = el.offsetHeight - tokens.H;
      if (totalScrollable <= 1) {
        return refState.hasScrolled ? 0 : clampedInitialP;
      }
      return clamp((scrollY - storyTop) / totalScrollable, 0, 1);
    };

    const isFinePointer =
      typeof window.matchMedia === "function" &&
      Boolean(window.matchMedia("(pointer: fine)")?.matches);

    refState.sy = window.scrollY || 0;
    refState.ty = refState.sy;

    const onScroll = () => {
      refState.hasScrolled = true;
      const now = performance.now();
      if (!isFinePointer || reducedMotion || now - refState.lastWheelMs > 250) {
        refState.sy = window.scrollY || 0;
        refState.ty = refState.sy;
      }
      refState.p = computeScrollProgress(refState.sy);
    };

    const onWheel = (e: WheelEvent) => {
      if (!isFinePointer || reducedMotion) return;
      if (e.ctrlKey || e.metaKey || e.deltaY === 0) return;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > tokens.H) return;

      e.preventDefault();
      refState.hasScrolled = true;
      const deltaMultiplier = e.deltaMode === 1 ? 32 : 1;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      refState.ty = clamp(
        refState.ty + e.deltaY * deltaMultiplier * 0.75,
        0,
        maxScroll,
      );
      refState.lastWheelMs = performance.now();
      window.scrollTo(0, refState.ty);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: false });

    let rafId = 0;
    let lastTimeMs = performance.now();

    const tick = (nowMs: number) => {
      const dtMs = Math.min(64, Math.max(0, nowMs - lastTimeMs));
      lastTimeMs = nowMs;
      const dtSec = dtMs / 1000;

      if (reducedMotion) {
        refState.elapsedSec = 6;
      } else {
        refState.elapsedSec += dtSec;
      }

      if (
        isFinePointer &&
        !reducedMotion &&
        nowMs - refState.lastWheelMs > 250 &&
        Math.abs(refState.ty - (window.scrollY || 0)) > 0.5
      ) {
        refState.ty = window.scrollY || 0;
      }

      if (!reducedMotion && isFinePointer && Math.abs(refState.ty - refState.sy) > 0.25) {
        const kScroll = 1 - Math.pow(1 - 0.06, dtMs / 16.67);
        refState.sy += (refState.ty - refState.sy) * kScroll;
        refState.p = computeScrollProgress(refState.sy);
      }

      const p = refState.p;
      if (p > 0.01) {
        refState.hasScrolledAway = true;
      }
      const targetPoses = CAN_THO_STORY_CARDS.map((_, i) =>
        computeTargetCardPose(i, p, tokens),
      );

      let posesChanged = false;
      if (reducedMotion || (p <= 0.004 && !refState.hasScrolledAway)) {
        posesChanged = targetPoses.some((tgt, i) => {
          const cur = refState.cardPoses[i];
          return (
            !cur ||
            Math.abs(tgt.x - cur.x) > 0.05 ||
            Math.abs(tgt.y - cur.y) > 0.05 ||
            Math.abs(tgt.rot - cur.rot) > 0.02 ||
            Math.abs(tgt.opacity - cur.opacity) > 0.005
          );
        });
        if (posesChanged) {
          refState.cardPoses = targetPoses;
        }
      } else {
        refState.cardPoses = refState.cardPoses.map((cur, i) => {
          const next = stepCardInertia(cur, targetPoses[i], i, dtMs);
          if (
            Math.abs(next.x - cur.x) > 0.05 ||
            Math.abs(next.y - cur.y) > 0.05 ||
            Math.abs(next.rot - cur.rot) > 0.02 ||
            Math.abs(next.opacity - cur.opacity) > 0.005
          ) {
            posesChanged = true;
          }
          return next;
        });
      }

      const settled = areCardsSettled(refState.cardPoses, targetPoses);
      const rawSkyTarget = clamp((p - 0.62) / (0.74 - 0.62), 0, 1);
      const skyAllowed = p >= 0.62 && settled;
      const desiredSky = skyAllowed ? rawSkyTarget : 0;

      let skyChanged = false;
      if (reducedMotion) {
        if (refState.skyGateProgress !== rawSkyTarget) {
          refState.skyGateProgress = rawSkyTarget;
          skyChanged = true;
        }
      } else {
        const kSky = 1 - Math.pow(1 - 0.09, dtMs / 16.67);
        const rawNextSky = lerp(refState.skyGateProgress, desiredSky, kSky);
        const snappedSky =
          Math.abs(desiredSky - rawNextSky) < 0.002 ? desiredSky : rawNextSky;
        if (snappedSky !== refState.skyGateProgress) {
          refState.skyGateProgress = snappedSky;
          skyChanged = true;
        }
      }

      if (p < 0.05) {
        refState.processRevealSec = 0;
      } else if (p > 0.078) {
        refState.processRevealSec = reducedMotion ? 2 : refState.processRevealSec + dtSec;
      }

      if (refState.skyGateProgress < 0.85) {
        refState.skyWordsRevealSec = 0;
      } else if (refState.skyGateProgress >= 0.99) {
        refState.skyWordsRevealSec = reducedMotion ? 2 : refState.skyWordsRevealSec + dtSec;
      }

      const darkNow = p > 0.985;
      if (darkNow !== refState.lastDarkNav) {
        refState.lastDarkNav = darkNow;
        onDarkNavChangeRef.current?.(darkNow);
      }

      const pChanged = Math.abs(refState.p - refState.lastRenderedP) > 0.0001;
      const reducedMotionChanged = reducedMotion !== refState.lastReducedMotion;
      const introActive = !reducedMotion && refState.elapsedSec < 5.6;
      const processRevealing = !reducedMotion && p > 0.078 && refState.processRevealSec < 1.85;
      const skyWordsRevealing =
        !reducedMotion && refState.skyGateProgress >= 0.99 && refState.skyWordsRevealSec < 1.7;
      const cameraBobbing = !reducedMotion && p >= 0.74 && p <= 0.88;

      if (
        pChanged ||
        reducedMotionChanged ||
        introActive ||
        posesChanged ||
        skyChanged ||
        processRevealing ||
        skyWordsRevealing ||
        cameraBobbing ||
        Math.abs(refState.ty - refState.sy) > 0.25
      ) {
        refState.lastRenderedP = refState.p;
        refState.lastReducedMotion = reducedMotion;
        setFrame({
          p: refState.p,
          elapsedSec: refState.elapsedSec,
          skyGateProgress: refState.skyGateProgress,
          processRevealSec: refState.processRevealSec,
          skyWordsRevealSec: refState.skyWordsRevealSec,
          cardPoses: refState.cardPoses,
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onWheel);
    };
  }, [clampedInitialP, reducedMotion, tokens]);

  const { p, elapsedSec, skyGateProgress, processRevealSec, skyWordsRevealSec, cardPoses } =
    frame;

  const morphState = useMemo(() => {
    if (reducedMotion || p > 0.02) {
      return {
        revealedCount: HERO_CHARS.length,
        iconsRemaining: 0,
        activeSquashProgress: 0,
        activeLetterWipe: 1,
        didConsumeIconThisStep: false,
        squashingIconIndex: null,
      };
    }
    return computeMorphState(elapsedSec, HERO_HEADLINE_TEXT);
  }, [elapsedSec, p, reducedMotion]);

  const planePose = useMemo(() => {
    if (reducedMotion || p > 0.02) {
      return { visible: false, x: 0, y: 0, rot: 0, scale: 1, opacity: 0 };
    }
    return evaluatePlaneFlight(elapsedSec, tokens.W, tokens.H);
  }, [elapsedSec, p, reducedMotion, tokens.H, tokens.W]);

  const cameraSky = useMemo(
    () =>
      computeCameraAndSkyState(
        p,
        skyGateProgress,
        elapsedSec,
        tokens.n,
        tokens.isMobile,
      ),
    [elapsedSec, p, skyGateProgress, tokens.isMobile, tokens.n],
  );

  const skyVisible = skyGateProgress > 0.001;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    try {
      video.playbackRate = 0.6;
      if (skyVisible && !reducedMotion) {
        const maybePromise = video.play?.();
        maybePromise?.catch?.(() => {});
      } else {
        video.pause?.();
      }
    } catch {
      // jsdom media APIs may be unimplemented
    }
  }, [reducedMotion, skyVisible]);

  // Hero scroll-away fade: navHeight + 1.9*hfs -> navHeight + 0.55*hfs
  const navHeight = 86 * tokens.n;
  const scrollDelta = p * (15 * tokens.H);
  const headlineTop = 0.41 * tokens.H - scrollDelta;
  const fadeStartTop = navHeight + 1.9 * tokens.hfs;
  const fadeEndTop = navHeight + 0.55 * tokens.hfs;
  const headlineOpacity = clamp(
    (headlineTop - fadeEndTop) / Math.max(1, fadeStartTop - fadeEndTop),
    0,
    1,
  );

  const processBlockOpacity =
    p < 0.05 ? 0 : clamp((p - 0.05) / (0.075 - 0.05), 0, 1);

  const getProcessWordStyle = (wordIdx: number): CSSProperties => {
    if (reducedMotion) {
      return { opacity: 1, transform: "translateY(0em)", filter: "blur(0px)" };
    }
    if (p <= 0.078) {
      return { opacity: 0, transform: "translateY(0.35em)", filter: "blur(6px)" };
    }
    const u = clamp((processRevealSec - wordIdx * 0.11) / 0.55, 0, 1);
    const e = easeOutCubic(u);
    return {
      opacity: e,
      transform: `translateY(${((1 - e) * 0.35).toFixed(3)}em)`,
      filter: `blur(${((1 - e) * 6).toFixed(2)}px)`,
    };
  };

  const processSubOpacity = reducedMotion
    ? 1
    : p <= 0.078
      ? 0
      : easeOutCubic(clamp((processRevealSec - 0.7) / 0.5, 0, 1));

  const processCtaProgress = reducedMotion
    ? 1
    : p <= 0.078
      ? 0
      : easeOutCubic(clamp((processRevealSec - 0.85) / 0.5, 0, 1));

  const getSkyWordStyle = (startSec: number): CSSProperties => {
    if (reducedMotion) {
      return { opacity: 1, transform: "translateY(0em)", filter: "blur(0px)" };
    }
    if (skyGateProgress < 0.99) {
      return { opacity: 0, transform: "translateY(0.3em)", filter: "blur(6px)" };
    }
    const u = clamp((skyWordsRevealSec - startSec) / 0.6, 0, 1);
    const e = easeOutCubic(u);
    return {
      opacity: e,
      transform: `translateY(${((1 - e) * 0.3).toFixed(3)}em)`,
      filter: `blur(${((1 - e) * 6).toFixed(2)}px)`,
    };
  };

  const getCardDisplayPose = (i: number): CardPose => {
    const basePose = cardPoses[i] ?? computeTargetCardPose(i, p, tokens);
    if (reducedMotion || p > 0.004 || i >= 6) {
      return basePose;
    }
    const startSec = HERO_CARD_RISE_STARTS[i] ?? 0.6;
    if (elapsedSec < startSec) {
      return {
        ...basePose,
        y: tokens.H + tokens.cw * 1.2,
        rot: 8,
        opacity: 0,
      };
    }
    const riseU = clamp((elapsedSec - startSec) / 0.7, 0, 1);
    if (riseU >= 1) {
      return basePose;
    }
    const e = easeBackOut(riseU, 1.15);
    return {
      ...basePose,
      y: lerp(tokens.H + tokens.cw * 1.2, basePose.y, e),
      rot: lerp(8, basePose.rot, e),
      opacity: clamp((elapsedSec - startSec) / 0.12, 0, 1),
    };
  };

  const iconsOffsetIndex = PIXEL_ICONS.length - morphState.iconsRemaining;

  const getIconSlotStyle = (idx: number): CSSProperties => {
    const sizePx = `${tokens.ic}px`;
    if (reducedMotion || morphState.iconsRemaining === 0) {
      return {
        width: 0,
        height: sizePx,
        opacity: 0,
        overflow: "hidden",
        display: "inline-block",
      };
    }

    if (idx < iconsOffsetIndex) {
      return {
        width: 0,
        height: sizePx,
        opacity: 0,
        overflow: "hidden",
        display: "inline-block",
      };
    }

    if (
      idx === iconsOffsetIndex &&
      morphState.didConsumeIconThisStep &&
      morphState.revealedCount > 0
    ) {
      const sq = morphState.activeSquashProgress;
      const sx = lerp(1, 1.25, sq);
      const sy = lerp(1, 0.16, sq);
      const rot = sq < 1 ? lerp(0, -28, sq) : lerp(-28, -90, morphState.activeLetterWipe);
      const op = sq < 1 ? 1 : clamp(1 - morphState.activeLetterWipe, 0, 1);
      return {
        width: sizePx,
        height: sizePx,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        opacity: op,
        transform: `scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`,
        filter: `brightness(${(1 - sq).toFixed(2)})`,
      };
    }

    // Pop-in before morph: plane lands at 1.27s, icons 2..7 pop at 1.27 + 0.03 + j*0.07
    const popStart = idx === 0 ? 1.27 : 1.27 + 0.03 + (idx - 1) * 0.07;
    if (elapsedSec < popStart) {
      return {
        width: sizePx,
        height: sizePx,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        opacity: 0,
        transform: "scale(0.3)",
      };
    }

    const popScaleU = clamp((elapsedSec - popStart) / 0.32, 0, 1);
    const popFadeU = clamp((elapsedSec - popStart) / 0.12, 0, 1);
    const scale = easeBackOut(popScaleU, 1.15);
    return {
      width: sizePx,
      height: sizePx,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      opacity: popFadeU,
      transform: `scale(${scale.toFixed(3)})`,
    };
  };

  return (
    <section
      id="story"
      ref={sectionRef}
      className="story-section"
      data-testid="scroll-story-section"
    >
      <header className="story-hero">
        <div
          className="hero-headline-holder"
          role="heading"
          aria-level={2}
          aria-label={HERO_HEADLINE_TEXT}
          data-testid="hero-headline"
          style={{
            opacity: headlineOpacity,
            fontSize: `${tokens.hfs}px`,
          }}
        >
          {HERO_CHARS.map((ch, idx) => {
            const isRevealed = idx < morphState.revealedCount;
            const isActiveChar =
              idx === morphState.revealedCount - 1 &&
              morphState.revealedCount < HERO_CHARS.length &&
              !reducedMotion;
            const wipe = isActiveChar ? morphState.activeLetterWipe : isRevealed ? 1 : 0;

            return (
              <span
                key={`${idx}-${ch}`}
                className="hero-char"
                style={{
                  whiteSpace: ch === " " ? "pre" : undefined,
                  opacity: isRevealed ? (isActiveChar ? (wipe > 0 ? 1 : 0) : 1) : 0,
                  clipPath: `inset(0 ${((1 - wipe) * 100).toFixed(1)}% 0 0)`,
                  display: isRevealed ? "inline-block" : "none",
                }}
              >
                {ch}
              </span>
            );
          })}

          <span
            className="hero-icons-layer"
            style={{
              marginLeft:
                morphState.revealedCount > 0 && morphState.iconsRemaining > 0
                  ? `${(tokens.ic * 0.32).toFixed(2)}px`
                  : "0px",
              gap: `${(tokens.ic * 0.2).toFixed(2)}px`,
            }}
          >
            {PIXEL_ICONS.map((icon, idx) => (
              <span
                key={icon.id}
                className="hero-icon-slot"
                style={getIconSlotStyle(idx)}
              >
                <PixelIcon
                  icon={icon}
                  style={{ width: "100%", height: "100%", display: "block" }}
                />
              </span>
            ))}
          </span>
        </div>

        <div
          className="paper-plane-sprite"
          data-testid="paper-plane-sprite"
          style={{
            ...computeSpriteCropStyle(CROP_BOXES.paperPlane, STORY_ASSETS.stickerPlane),
            opacity: planePose.visible ? planePose.opacity : 0,
            transform: `translate3d(${planePose.x.toFixed(2)}px, ${planePose.y.toFixed(2)}px, 0) rotate(${planePose.rot.toFixed(2)}deg) scale(${planePose.scale.toFixed(3)})`,
          }}
          aria-hidden="true"
        />
      </header>

      <div className="pinned-stage" data-testid="pinned-stage">
        <div
          className="process-block"
          data-testid="process-block"
          style={{ opacity: processBlockOpacity }}
        >
          <p className="process-headline">
            <span className="process-word is-muted" style={getProcessWordStyle(0)}>
              Từ
            </span>{" "}
            <span className="process-word" style={getProcessWordStyle(1)}>
              quán
            </span>{" "}
            <span className="process-word" style={getProcessWordStyle(2)}>
              hẻm
            </span>{" "}
            <span
              className="process-chip"
              data-testid="process-chip"
              style={computeGridCellStyle("C-TR", true)}
              aria-hidden="true"
            />{" "}
            <span className="process-word is-muted" style={getProcessWordStyle(3)}>
              đến
            </span>{" "}
            <span className="process-word" style={getProcessWordStyle(4)}>
              bàn
            </span>{" "}
            <span className="process-word" style={getProcessWordStyle(5)}>
              roll
            </span>
            <br />
            <span className="process-word" style={getProcessWordStyle(6)}>
              lọc
            </span>{" "}
            <span className="process-word is-muted" style={getProcessWordStyle(7)}>
              chuẩn
            </span>{" "}
            <span className="process-word" style={getProcessWordStyle(8)}>
              ba
            </span>{" "}
            <span className="process-word" style={getProcessWordStyle(9)}>
              ngày
            </span>{" "}
            <span className="process-word" style={getProcessWordStyle(10)}>
              không
            </span>{" "}
            <span className="process-word" style={getProcessWordStyle(11)}>
              trùng
            </span>
          </p>

          <p
            className="process-subline process-sub"
            style={{ opacity: processSubOpacity }}
          >
            Cào dữ liệu Google Maps Cần Thơ · Lưu giá thực tế &amp; note cá nhân · Khóa 72 giờ sau khi chốt.
          </p>

          <button
            type="button"
            className="process-cta"
            tabIndex={processBlockOpacity < 0.05 || skyGateProgress > 0.5 ? -1 : 0}
            style={{
              opacity: processCtaProgress,
              transform: `translateY(${((1 - processCtaProgress) * 8).toFixed(2)}px)`,
              pointerEvents: skyGateProgress > 0.5 ? "none" : undefined,
            }}
            onClick={() => onOpenWorkspace?.("roll")}
          >
            <span>Mở Bàn Gacha 6 Thẻ</span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 8h10M9 4l4 4-4 4" />
            </svg>
          </button>
        </div>

        <div
          className="story-cards-layer"
          data-testid="story-cards-layer"
          style={{ "--cw": String(tokens.cw) } as CSSProperties}
        >
          {CAN_THO_STORY_CARDS.map((card, i) => {
            const pose = getCardDisplayPose(i);
            return (
              <button
                key={card.index}
                type="button"
                className="story-card"
                data-card-index={card.index}
                aria-label={`${card.name} — ${card.dishName}`}
                tabIndex={pose.opacity < 0.05 || skyGateProgress > 0.5 ? -1 : 0}
                onClick={() => onOpenWorkspace?.("roll")}
                style={
                  {
                    ...computeGridCellStyle(card.cell),
                    "--rarity-dot": card.rarityHex,
                    opacity: pose.opacity,
                    transform: `translate3d(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px, 0) rotate(${pose.rot.toFixed(2)}deg) scale(${pose.scale.toFixed(3)})`,
                    zIndex: card.index + 1,
                    pointerEvents: skyGateProgress > 0.5 ? "none" : undefined,
                  } as CSSProperties
                }
              >
                <span className="story-card-meta">
                  <span className="story-card-meta-top">
                    <span className="story-rarity-dot" aria-hidden="true" />
                    <span className="story-card-title">{card.name}</span>
                  </span>
                  <span className="story-card-sub">
                    {card.dishName} · {card.district} · {card.priceFormatted} · ★{" "}
                    {card.rating.toFixed(1)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div
          className="sky-panel"
          data-testid="sky-panel"
          style={{
            opacity: skyVisible ? 1 : 0,
            clipPath: cameraSky.skyWindowInset,
          }}
        >
          <div
            className="sky-plate"
            style={{
              backgroundImage: `url("${STORY_ASSETS.skyPlate}")`,
              transform: `scale(${cameraSky.plateScale.toFixed(4)})`,
            }}
            aria-hidden="true"
          />

          <video
            ref={videoRef}
            className="sky-video"
            src={STORY_ASSETS.skyVideo}
            muted
            loop
            playsInline
            data-testid="sky-video"
            style={{
              opacity: skyVisible && !reducedMotion ? 0.78 : 0,
              transform: `scale(${cameraSky.plateScale.toFixed(4)})`,
            }}
          />

          <div
            className="sky-camera"
            data-testid="sky-camera"
            style={{
              ...computeSpriteCropStyle(CROP_BOXES.camera, STORY_ASSETS.camera),
              transform: `translate(-50%, -50%) translateY(${cameraSky.cameraBobPx.toFixed(2)}px) perspective(900px) rotateY(${cameraSky.cameraYawDeg.toFixed(2)}deg) scale(${cameraSky.cameraScale.toFixed(4)})`,
            }}
            aria-hidden="true"
          />

          <div className="sky-words-tl">
            <span className="sky-word is-muted" style={getSkyWordStyle(0)}>
              Không
            </span>{" "}
            <span className="sky-word is-muted" style={getSkyWordStyle(0.1)}>
              chỉ
            </span>{" "}
            <span className="sky-word" style={getSkyWordStyle(0.2)}>
              chọn
            </span>{" "}
            <span className="sky-word" style={getSkyWordStyle(0.3)}>
              đại
            </span>
          </div>

          <div className="sky-words-br">
            <span className="sky-word is-muted" style={getSkyWordStyle(0.45)}>
              Món
            </span>{" "}
            <span className="sky-word" style={getSkyWordStyle(0.54)}>
              ngon
            </span>{" "}
            <span className="sky-word is-muted" style={getSkyWordStyle(0.63)}>
              đúng
            </span>{" "}
            <span className="sky-word" style={getSkyWordStyle(0.72)}>
              gu
            </span>{" "}
            <span className="sky-word" style={getSkyWordStyle(0.81)}>
              &amp;
            </span>{" "}
            <span className="sky-word" style={getSkyWordStyle(0.9)}>
              giá
            </span>{" "}
            <span className="sky-word" style={getSkyWordStyle(0.99)}>
              thật
            </span>
          </div>
        </div>

        <div
          className="blackout-layer"
          data-testid="blackout-layer"
          style={{ opacity: cameraSky.blackoutOpacity }}
          aria-hidden="true"
        />
      </div>
    </section>
  );
}
