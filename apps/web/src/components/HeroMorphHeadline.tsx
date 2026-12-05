import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import {
  CROP_BOXES,
  HERO_HEADLINE_TEXT,
  PIXEL_ICONS,
  STORY_ASSETS,
  computeSpriteCropStyle,
} from "../scrollStory/storyData";
import {
  clamp,
  computeMorphState,
  computeScalingTokens,
  evaluatePlaneFlight,
  lerp,
  type ScalingTokens,
} from "../scrollStory/storyMath";
import { PixelIcon } from "./PixelIcon";

export interface HeroMorphHeadlineProps {
  tokens?: ScalingTokens;
}

const HERO_CHARS = Array.from(HERO_HEADLINE_TEXT);
const MORPH_COMPLETE_SEC = 5.6;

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

export function HeroMorphHeadline({ tokens: externalTokens }: HeroMorphHeadlineProps) {
  const headlineRef = useRef<HTMLHeadingElement | null>(null);
  const [measuredTokens, setMeasuredTokens] = useState<ScalingTokens>(getViewportTokens);
  const tokens = externalTokens ?? measuredTokens;

  const [reducedMotion, setReducedMotion] = useState<boolean>(getInitialReducedMotion);
  const [elapsedSec, setElapsedSec] = useState<number>(() => (reducedMotion ? 6 : 0));

  useEffect(() => {
    if (externalTokens || typeof window === "undefined") return;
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
    if (reducedMotion) {
      setElapsedSec(6);
      return;
    }
    if (typeof window === "undefined") return;

    let rafId = 0;
    let lastTimeMs: number | null = null;
    let currentSec = 0;

    const tick = (nowMs: number) => {
      const rawDt = lastTimeMs === null ? 16.67 : nowMs - lastTimeMs;
      const dtMs = Math.min(64, Math.max(0, rawDt));
      lastTimeMs = nowMs;

      currentSec = Math.min(MORPH_COMPLETE_SEC, currentSec + dtMs / 1000);
      setElapsedSec(currentSec);

      if (currentSec < MORPH_COMPLETE_SEC) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  const planePose = reducedMotion
    ? { visible: false, x: 0, y: 0, rot: 0, scale: 0, opacity: 0 }
    : evaluatePlaneFlight(elapsedSec, tokens.W, tokens.H);

  const morphState = reducedMotion
    ? {
        revealedCount: HERO_CHARS.length,
        iconsRemaining: 0,
        activeSquashProgress: 1,
        activeLetterWipe: 1,
        didConsumeIconThisStep: false,
        squashingIconIndex: null,
      }
    : computeMorphState(elapsedSec, HERO_HEADLINE_TEXT);

  const headlineRect = planePose.visible
    ? headlineRef.current?.getBoundingClientRect()
    : undefined;
  const landingY =
    headlineRect && headlineRect.height > 0
      ? headlineRect.top + headlineRect.height / 2
      : Math.max(108, tokens.H * 0.155);
  const planeY = planePose.visible
    ? planePose.y - (tokens.H * 0.41 - landingY)
    : 0;

  const iconsOffsetIndex = PIXEL_ICONS.length - morphState.iconsRemaining;

  const getIconSlotStyle = (idx: number): CSSProperties => {
    const sizePx = `${tokens.ic}px`;
    if (reducedMotion || morphState.iconsRemaining === 0 || idx < iconsOffsetIndex) {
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
      const rot =
        sq < 1 ? lerp(0, -28, sq) : lerp(-28, -90, morphState.activeLetterWipe);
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

  const planeElement = (
    <div
      className="paper-plane-sprite hero-morph-plane"
      data-testid="paper-plane-sprite"
      style={{
        ...computeSpriteCropStyle(CROP_BOXES.paperPlane, STORY_ASSETS.stickerPlane),
        opacity: planePose.visible ? planePose.opacity : 0,
        transform: `translate3d(${planePose.x.toFixed(2)}px, ${planeY.toFixed(2)}px, 0) rotate(${planePose.rot.toFixed(2)}deg) scale(${planePose.scale.toFixed(3)})`,
      }}
      aria-hidden="true"
    />
  );

  return (
    <>
      <h1
        ref={headlineRef}
        className="hero-morph-h1"
        aria-label={HERO_HEADLINE_TEXT}
        data-testid="hero-headline"
        style={{ fontSize: `${tokens.hfs}px` }}
      >
        {HERO_CHARS.map((ch, idx) => {
          const isRevealed = idx < morphState.revealedCount;
          const isActiveChar =
            idx === morphState.revealedCount - 1 &&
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
          aria-hidden="true"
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
      </h1>

      {typeof document !== "undefined"
        ? createPortal(planeElement, document.body)
        : planeElement}
    </>
  );
}
