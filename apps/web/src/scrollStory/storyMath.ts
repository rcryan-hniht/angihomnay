import { HERO_HEADLINE_TEXT } from "./storyData";

export interface ScalingTokens {
  W: number;
  H: number;
  isMobile: boolean;
  u: number;
  n: number;
  hfs: number;
  ic: number;
  pfs: number;
  sfs: number;
  mfs: number;
  camw: number;
  cw: number;
}

export interface CardPose {
  x: number;
  y: number;
  rot: number;
  scale: number;
  opacity: number;
}

export interface PlanePose {
  visible: boolean;
  x: number;
  y: number;
  rot: number;
  scale: number;
  opacity: number;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

export function easeInOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function cubicBezierSample(a: number, b: number, u: number): number {
  return 3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u;
}

/** Evaluates CSS cubic-bezier(0.25, 0.75, 0.2, 1) via binary search. */
export function easeGlide(t: number): number {
  const x = clamp(t, 0, 1);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  let lo = 0;
  let hi = 1;
  let u = x;
  for (let iter = 0; iter < 14; iter++) {
    u = 0.5 * (lo + hi);
    const estX = cubicBezierSample(0.25, 0.2, u);
    if (estX < x) {
      lo = u;
    } else {
      hi = u;
    }
  }
  return cubicBezierSample(0.75, 1, u);
}

export function computeScalingTokens(rawW: number, rawH: number): ScalingTokens {
  const W = rawW > 0 && Number.isFinite(rawW) ? rawW : 1440;
  const H = rawH > 0 && Number.isFinite(rawH) ? rawH : 900;
  const isMobile = W < 820 && W < H * 1.1;

  const u = Math.min(W / 1440, H / 800);
  const n = isMobile ? Math.min(1, W / 560) : clamp(W / 1440, 0.62, 1.25);
  const hfs = isMobile ? Math.min(W * 0.11, H * 0.085) : Math.min(W * 0.072, H * 0.132);
  const ic = hfs * 0.62;
  const pfs = isMobile ? Math.min(W * 0.082, 38) : Math.min(W * 0.0335, H * 0.062);
  const sfs = isMobile ? Math.min(W * 0.088, 42) : Math.min(W * 0.042, H * 0.078);
  const mfs = isMobile ? Math.min(W * 0.11, H * 0.075) : Math.min(W * 0.05, H * 0.1);
  const camw = isMobile ? Math.min(W * 0.62, H * 0.34) : Math.min(W * 0.19, H * 0.36);
  const cw = isMobile ? Math.min(W * 0.3, H * 0.2) : Math.min(W / 1440, H / 780) * 218;

  return { W, H, isMobile, u, n, hfs, ic, pfs, sfs, mfs, camw, cw };
}

export function applyScalingTokensToRoot(
  rawW: number,
  rawH: number,
  root?: HTMLElement,
): ScalingTokens {
  const tokens = computeScalingTokens(rawW, rawH);
  const target = root ?? (typeof document !== "undefined" ? document.documentElement : undefined);
  if (target) {
    target.style.setProperty("--u", `${tokens.u}px`);
    target.style.setProperty("--n", `${tokens.n}px`);
    target.style.setProperty("--hfs", `${tokens.hfs}px`);
    target.style.setProperty("--ic", `${tokens.ic}px`);
    target.style.setProperty("--pfs", `${tokens.pfs}px`);
    target.style.setProperty("--sfs", `${tokens.sfs}px`);
    target.style.setProperty("--mfs", `${tokens.mfs}px`);
    target.style.setProperty("--camw", `${tokens.camw}px`);
    target.style.setProperty("--cw", `${tokens.cw}`);
  }
  return tokens;
}

export function computeAngularStepDeg(cw: number, R: number): number {
  if (R <= 0) return 0;
  const ratio = clamp((1.05 * cw) / (2 * R), -1, 1);
  return (2 * Math.asin(ratio) * 180) / Math.PI;
}

export function computeFanPose(i: number, tokens: ScalingTokens): CardPose {
  const { W, H, isMobile, cw } = tokens;
  if (i >= 6) {
    return { x: W * 0.5, y: H * 1.4, rot: 0, scale: 1, opacity: 0 };
  }
  const R = isMobile ? W * 1.35 : (1250 * W) / 1440;
  const stepDeg = computeAngularStepDeg(cw, R);
  const thetaDeg = (i - 2.5) * stepDeg;
  const thetaRad = (thetaDeg * Math.PI) / 180;
  const cx = isMobile ? W * 0.5 : W * 0.55;
  const cy = H * 0.86 + R;
  const x = cx + R * Math.sin(thetaRad) - (isMobile ? 0 : W * 0.02);
  const y = cy - R * Math.cos(thetaRad) + (isMobile ? cw * 0.2 : 0);

  return { x, y, rot: thetaDeg, scale: 1, opacity: 1 };
}

const DESKTOP_SCATTER: readonly [number, number, number][] = [
  [0.08, 0.46, -20],
  [0.2, 0.86, -12],
  [0.8, 0.84, 14],
  [0.38, 1.04, -8],
  [0.92, 0.42, 16],
  [0.62, 1.04, 9],
];

const MOBILE_SCATTER: readonly [number, number, number][] = [
  [0.06, 0.6, -20],
  [0.45, 0.66, 12],
  [0.94, 0.6, 16],
  [0.22, 0.93, -14],
  [0.72, 0.96, 9],
  [0.5, 1.3, 0],
];

export function computeScatterPose(i: number, tokens: ScalingTokens): CardPose {
  const { W, H, isMobile } = tokens;
  if (i >= 6) {
    return { x: W * 0.5, y: H * 1.4, rot: 0, scale: 1, opacity: 0 };
  }
  const table = isMobile ? MOBILE_SCATTER : DESKTOP_SCATTER;
  const [xf, rawYf, rot] = table[i];
  const yf = H < 500 && rawYf < 0.1 ? rawYf + 0.08 : rawYf;
  return { x: W * xf, y: H * yf, rot, scale: 1, opacity: 1 };
}

export function computePilePose(i: number, tokens: ScalingTokens): CardPose {
  const { W, H, cw } = tokens;
  const x = W * 0.5 + ((i % 3) - 1) * cw * 0.08;
  const y = H * 0.62 + (((i * 7) % 5) - 2) * cw * 0.04;
  const sign = i % 2 === 0 ? 1 : -1;
  const rot = sign * (4 + i * 1.3);
  return { x, y, rot, scale: 1, opacity: 1 };
}

export function computeWheelPose(i: number, wheelProgress: number, tokens: ScalingTokens): CardPose {
  const { W, H, isMobile, cw } = tokens;
  const rotSlots = -3 * wheelProgress;
  const slot = ((((i + rotSlots) % 12) + 12) % 12) - 5.5;
  const R = isMobile ? W * 1.2 : (900 * W) / 1440;
  const stepDeg = computeAngularStepDeg(cw, R);
  const angleDeg = slot * stepDeg;
  const angleRad = (angleDeg * Math.PI) / 180;
  const cx = W * 0.5;
  const cy = (isMobile ? H * 0.76 : H * 0.82) + R;
  const x = cx + R * Math.sin(angleRad);
  const y = cy - R * Math.cos(angleRad);
  const opacity = Math.abs(angleDeg) < 62 ? 1 : 0;

  return { x, y, rot: angleDeg, scale: 1, opacity };
}

export function computeContinuousWheelSlotPose(
  index: number,
  totalSlots: number,
  rotSlots: number,
  dealProgress: number,
  tokens: ScalingTokens,
): CardPose {
  const virtualSlots = Math.max(12, totalSlots);
  const wrapped = (((index + rotSlots) % virtualSlots) + virtualSlots) % virtualSlots;
  const centerOffset = (virtualSlots - 1) / 2;
  const slot = wrapped - centerOffset;
  const R = tokens.isMobile ? tokens.W * 1.2 : (900 * tokens.W) / 1440;
  const stepDeg = computeAngularStepDeg(tokens.cw, R);
  const angleDeg = slot * stepDeg;
  const angleRad = (angleDeg * Math.PI) / 180;
  const cx = tokens.W * 0.5;
  const cy = (tokens.isMobile ? tokens.H * 0.74 : tokens.H * 0.78) + R;
  const clampedDeal = Math.max(0, Math.min(1, dealProgress));
  const staggeredDeal = Math.max(
    0,
    Math.min(1, (clampedDeal - Math.min(0.36, index * 0.03)) / 0.64),
  );
  const s = 1.15;
  const u = staggeredDeal - 1;
  const easedDeal = 1 + u * u * ((s + 1) * u + s);
  const x = cx + R * Math.sin(angleRad);
  const targetY = cy - R * Math.cos(angleRad);
  const y = targetY + (1 - easedDeal) * (tokens.H * 0.35 + tokens.cw * 0.6);
  const visible = Math.abs(angleDeg) < 62;

  return {
    x,
    y,
    rot: angleDeg,
    scale: 1,
    opacity: visible ? Math.min(1, staggeredDeal * 1.5) : 0,
  };
}

function blendPose(a: CardPose, b: CardPose, t: number): CardPose {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    rot: lerp(a.rot, b.rot, t),
    scale: lerp(a.scale, b.scale, t),
    opacity: lerp(a.opacity, b.opacity, t),
  };
}

export function computeTargetCardPose(i: number, p: number, tokens: ScalingTokens): CardPose {
  if (p <= 0.004) {
    return computeFanPose(i, tokens);
  }
  if (p < 0.085) {
    const t = easeInOutCubic((p - 0.004) / (0.085 - 0.004));
    return blendPose(computeFanPose(i, tokens), computeScatterPose(i, tokens), t);
  }
  if (p <= 0.21) {
    return computeScatterPose(i, tokens);
  }
  if (p < 0.31) {
    const t = easeInOutCubic((p - 0.21) / (0.31 - 0.21));
    return blendPose(computeScatterPose(i, tokens), computePilePose(i, tokens), t);
  }
  if (p < 0.41) {
    const t = easeGlide((p - 0.31) / (0.41 - 0.31));
    return blendPose(computePilePose(i, tokens), computeWheelPose(i, 0, tokens), t);
  }
  if (p <= 0.57) {
    const wheelProgress = easeInOutCubic((p - 0.41) / (0.57 - 0.41));
    return computeWheelPose(i, wheelProgress, tokens);
  }
  return computeWheelPose(i, 1, tokens);
}

export function stepCardInertia(
  current: CardPose,
  target: CardPose,
  i: number,
  dtMs: number,
): CardPose {
  const w = 0.055 + (i % 4) * 0.008;
  const dt = Math.max(0, dtMs);
  const k = 1 - Math.pow(1 - w, dt / 16.67);
  return blendPose(current, target, k);
}

export function areCardsSettled(
  current: readonly CardPose[],
  target: readonly CardPose[],
): boolean {
  const count = Math.min(current.length, target.length);
  for (let i = 0; i < count; i++) {
    const cur = current[i];
    const tgt = target[i];
    if (cur.opacity > 0.05 || tgt.opacity > 0.05) {
      if (
        Math.abs(cur.x - tgt.x) > 3 ||
        Math.abs(cur.y - tgt.y) > 3 ||
        Math.abs(cur.rot - tgt.rot) > 1
      ) {
        return false;
      }
    }
  }
  return true;
}

interface PlaneKeyframe {
  t: number;
  xPct: number;
  yPct: number;
}

const PLANE_KEYFRAMES: readonly PlaneKeyframe[] = [
  { t: 0.33, xPct: -3, yPct: 73 },
  { t: 0.45, xPct: 4, yPct: 71 },
  { t: 0.6, xPct: 13, yPct: 65 },
  { t: 0.7, xPct: 22, yPct: 55 },
  { t: 0.8, xPct: 31, yPct: 44 },
  { t: 0.87, xPct: 32.5, yPct: 47.5 },
  { t: 0.93, xPct: 26, yPct: 48 },
  { t: 1.0, xPct: 21.5, yPct: 45 },
  { t: 1.07, xPct: 22.5, yPct: 51.5 },
  { t: 1.15, xPct: 27, yPct: 52 },
];

function catmullRomValue(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * u3)
  );
}

function catmullRomDeriv(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const u2 = u * u;
  return (
    0.5 *
    ((-p0 + p2) +
      2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * u +
      3 * (-p0 + 3 * p1 - 3 * p2 + p3) * u2)
  );
}

export function evaluatePlaneFlight(t: number, rawW: number, rawH: number): PlanePose {
  const tokens = computeScalingTokens(rawW, rawH);
  const { W, H, ic } = tokens;
  const landXPct = ((W * 0.5 - 3.6 * ic) / W) * 100;
  const landing: PlaneKeyframe = { t: 1.27, xPct: landXPct, yPct: 41 };

  if (t < 0.33 || t > 1.33) {
    return { visible: false, x: -W * 0.03, y: H * 0.73, rot: 0, scale: 1, opacity: 0 };
  }

  const points: PlaneKeyframe[] = [...PLANE_KEYFRAMES, landing];
  if (t >= 1.27) {
    const fadeU = clamp((t - 1.27) / (1.33 - 1.27), 0, 1);
    const prev = points[points.length - 2];
    const dx = ((landing.xPct - prev.xPct) / 100) * W;
    const dy = ((landing.yPct - prev.yPct) / 100) * H;
    const rot = (Math.atan2(dy, dx) * 180) / Math.PI + 18;
    return {
      visible: true,
      x: (landing.xPct / 100) * W,
      y: (landing.yPct / 100) * H,
      rot,
      scale: lerp(1, 0.6, fadeU),
      opacity: lerp(1, 0, fadeU),
    };
  }

  let seg = points.length - 2;
  for (let idx = 0; idx < points.length - 1; idx++) {
    if (t >= points[idx].t && t <= points[idx + 1].t) {
      seg = idx;
      break;
    }
  }

  const k0 = points[Math.max(0, seg - 1)];
  const k1 = points[seg];
  const k2 = points[seg + 1];
  const k3 = points[Math.min(points.length - 1, seg + 2)];
  const span = Math.max(1e-4, k2.t - k1.t);
  const u = clamp((t - k1.t) / span, 0, 1);

  const xPct = catmullRomValue(k0.xPct, k1.xPct, k2.xPct, k3.xPct, u);
  const yPct = catmullRomValue(k0.yPct, k1.yPct, k2.yPct, k3.yPct, u);
  const dx = (catmullRomDeriv(k0.xPct, k1.xPct, k2.xPct, k3.xPct, u) / 100) * W;
  const dy = (catmullRomDeriv(k0.yPct, k1.yPct, k2.yPct, k3.yPct, u) / 100) * H;
  const rot = (Math.atan2(dy, dx) * 180) / Math.PI + 18;

  return {
    visible: true,
    x: (xPct / 100) * W,
    y: (yPct / 100) * H,
    rot,
    scale: 1,
    opacity: 1,
  };
}

export function computeMorphState(
  t: number,
  totalChars = HERO_HEADLINE_TEXT,
): {
  revealedCount: number;
  iconsRemaining: number;
  activeSquashProgress: number;
  activeLetterWipe: number;
  didConsumeIconThisStep: boolean;
  squashingIconIndex: number | null;
} {
  const chars = Array.from(totalChars);
  const totalNonSpace = chars.filter((ch) => ch.trim().length > 0).length || 1;
  const stepSec = 0.22;
  const startSec = 1.9;

  if (t < startSec) {
    return {
      revealedCount: 0,
      iconsRemaining: 7,
      activeSquashProgress: 0,
      activeLetterWipe: 0,
      didConsumeIconThisStep: false,
      squashingIconIndex: null,
    };
  }

  const stepFloat = (t - startSec) / stepSec;
  if (stepFloat >= chars.length) {
    return {
      revealedCount: chars.length,
      iconsRemaining: 0,
      activeSquashProgress: 0,
      activeLetterWipe: 1,
      didConsumeIconThisStep: false,
      squashingIconIndex: null,
    };
  }

  const activeIdx = Math.floor(stepFloat);
  const stepFrac = stepFloat - activeIdx;
  const lettersLeft = chars.slice(activeIdx).filter((ch) => ch.trim().length > 0).length;
  const lettersLeftAfter = chars.slice(activeIdx + 1).filter((ch) => ch.trim().length > 0).length;
  const iconsRemaining = Math.ceil((7 * lettersLeft) / totalNonSpace);
  const iconsAfterStep = Math.ceil((7 * lettersLeftAfter) / totalNonSpace);
  const didConsumeIconThisStep = iconsAfterStep < iconsRemaining;
  const squashingIconIndex = didConsumeIconThisStep ? 7 - iconsRemaining : null;

  return {
    revealedCount: activeIdx + 1,
    iconsRemaining,
    activeSquashProgress: didConsumeIconThisStep ? clamp(stepFrac / 0.45, 0, 1) : 0,
    activeLetterWipe: clamp((stepFrac - 0.32) / (0.9 - 0.32), 0, 1),
    didConsumeIconThisStep,
    squashingIconIndex,
  };
}

export function computeCameraAndSkyState(
  p: number,
  skyGateProgress: number,
  timeSec: number,
  n: number,
  isMobile = false,
): {
  skyWindowInset: string;
  skyRadiusPx: number;
  plateScale: number;
  cameraScale: number;
  cameraYawDeg: number;
  cameraBobPx: number;
  blackoutOpacity: number;
  isDarkNav: boolean;
} {
  const g = easeInOutCubic(clamp(skyGateProgress, 0, 1));
  const top = lerp(isMobile ? 36 : 28, 0, g);
  const right = lerp(isMobile ? 29 : 41.5, 0, g);
  const bottom = lerp(isMobile ? 48 : 52, 0, g);
  const left = lerp(isMobile ? 29 : 41.5, 0, g);
  const skyRadiusPx = lerp(14, 0, g);
  const skyWindowInset = `inset(${top.toFixed(2)}% ${right.toFixed(2)}% ${bottom.toFixed(2)}% ${left.toFixed(2)}% round ${skyRadiusPx.toFixed(2)}px)`;
  const plateScale = lerp(1.18, 1, g);

  const yawT = clamp((p - 0.74) / (0.88 - 0.74), 0, 1);
  const cameraYawDeg = p < 0.74 ? -10 : p > 0.88 ? 10 : lerp(-10, 10, yawT);
  const cameraBobPx = p >= 0.74 && p <= 0.88 ? Math.sin(timeSec * 1.6) * 6 * n : 0;

  const rawQ = p <= 0.88 ? 0 : Math.pow(clamp((p - 0.88) / 0.09, 0, 1), 1.6);
  const gateMult = skyGateProgress < 0.9 ? 0 : clamp((skyGateProgress - 0.9) / 0.1, 0, 1);
  const q = rawQ * gateMult;

  const cameraScale = p >= 0.88 ? 1 + q * q * 28 : lerp(0.5, 1, g);
  const blackoutOpacity = clamp((q - 0.45) / (0.85 - 0.45), 0, 1);
  const isDarkNav = p > 0.985;

  return {
    skyWindowInset,
    skyRadiusPx,
    plateScale,
    cameraScale,
    cameraYawDeg,
    cameraBobPx,
    blackoutOpacity,
    isDarkNav,
  };
}
