import { describe, it, expect } from "vitest";
import {
  CLOUDFRONT_PREFIX,
  STORY_ASSETS,
  CROP_BOXES,
  CAN_THO_STORY_CARDS,
  PIXEL_ICON_PALETTE,
  PIXEL_ICONS,
  HERO_HEADLINE_TEXT,
  buildHiggsProxyUrl,
  computeSpriteCropStyle,
  computeGridCellStyle,
} from "../storyData";
import {
  computeScalingTokens,
  applyScalingTokensToRoot,
  computeAngularStepDeg,
  computeFanPose,
  computeScatterPose,
  computePilePose,
  computeWheelPose,
  computeContinuousWheelSlotPose,
  computeTargetCardPose,
  stepCardInertia,
  areCardsSettled,
  evaluatePlaneFlight,
  computeMorphState,
  computeCameraAndSkyState,
  type CardPose,
} from "../storyMath";

describe("storyData assets, sprites, Can Tho 12 cards, and pixel icons", () => {
  it("builds exact Higgsfield proxy URLs for raster assets and direct CloudFront URL for skyVideo", () => {
    const sample = buildHiggsProxyUrl("test.png", 900);
    expect(sample).toBe(
      `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(
        `${CLOUDFRONT_PREFIX}test.png`,
      )}&w=900&q=85`,
    );

    expect(STORY_ASSETS.gridA).toBe(
      buildHiggsProxyUrl("hf_20261118_061436_77e1a13d-60a0-4746-bf7b-53b2365609f5.png", 900),
    );
    expect(STORY_ASSETS.gridB).toBe(
      buildHiggsProxyUrl("hf_20261118_061435_8a1828bc-a149-44ea-80fd-c4c33eef7407.png", 900),
    );
    expect(STORY_ASSETS.gridC).toBe(
      buildHiggsProxyUrl("hf_20261118_061433_df51e37b-d8b8-40b1-9830-01ea6c20c83d.png", 900),
    );
    expect(STORY_ASSETS.gridCChip).toBe(
      buildHiggsProxyUrl("hf_20261118_061433_df51e37b-d8b8-40b1-9830-01ea6c20c83d.png", 300),
    );
    expect(STORY_ASSETS.skyPlate).toBe(
      buildHiggsProxyUrl("hf_20261118_061434_a222c9d2-715b-44b7-873f-0548d1624211.png", 2400),
    );
    expect(STORY_ASSETS.skyVideo).toBe(
      `${CLOUDFRONT_PREFIX}hf_20261118_065029_a6ae2ebb-cd79-41fd-ae60-6b66fdda04ee.mp4`,
    );
    expect(STORY_ASSETS.skyVideo).not.toContain("images.higgs.ai");
    expect(STORY_ASSETS.camera).toBe(
      buildHiggsProxyUrl("hf_20261118_061547_10365665-40d3-4390-944f-7bcb10dc6d4a.png", 1400),
    );
    expect(STORY_ASSETS.stickerPlane).toBe(
      buildHiggsProxyUrl("hf_20261118_061547_979f8673-f904-4102-90a0-6458bce33bc8.png", 1200),
    );
    expect(STORY_ASSETS.stickerSheet).toBe(
      buildHiggsProxyUrl("hf_20261118_061547_979f8673-f904-4102-90a0-6458bce33bc8.png", 700),
    );
  });

  it("computes sprite crop CSS for all 5 crop boxes and maps all 12 Can Tho story cards", () => {
    for (const [key, box] of Object.entries(CROP_BOXES)) {
      const url = key === "camera" ? STORY_ASSETS.camera : STORY_ASSETS.stickerSheet;
      const style = computeSpriteCropStyle(box, url);
      expect(style.backgroundImage).toContain(url);
      expect(style.backgroundRepeat).toBe("no-repeat");
      expect(style.backgroundSize).toMatch(/^\d+(\.\d+)?% \d+(\.\d+)?%$/);
      expect(style.backgroundPosition).toMatch(/^\d+(\.\d+)?% \d+(\.\d+)?%$/);

      const dx = box[2] - box[0];
      const dy = box[3] - box[1];
      const [sx, sy] = style.backgroundSize.split(" ").map((v) => parseFloat(v));
      expect(sx).toBeCloseTo(100 / dx, 2);
      expect(sy).toBeCloseTo(100 / dy, 2);
    }

    expect(CAN_THO_STORY_CARDS).toHaveLength(12);
    expect(CAN_THO_STORY_CARDS[0]).toMatchObject({
      index: 0,
      cell: "B-BR",
      name: "Vịt Nấu Chao Thành Giao",
      priceFormatted: "85.000đ",
      rarity: "legendary",
      rarityHex: "#F59E0B",
    });
    expect(CAN_THO_STORY_CARDS[11]).toMatchObject({
      index: 11,
      cell: "C-BR",
      name: "Cơm Gà Huỳnh Nhựt",
      priceFormatted: "35.000đ",
      rarity: "legendary",
      rarityHex: "#F59E0B",
    });

    const cell0 = computeGridCellStyle(CAN_THO_STORY_CARDS[0].cell);
    expect(cell0.backgroundImage).toContain(STORY_ASSETS.gridB);
    expect(cell0.backgroundSize).toBe("200% 200%");
    expect(cell0.backgroundPosition).toBe("100% 100%");

    const chipStyle = computeGridCellStyle("C-TR", true);
    expect(chipStyle.backgroundImage).toContain(STORY_ASSETS.gridCChip);
    expect(chipStyle.backgroundPosition).toBe("100% 0%");

    const tlStyle = computeGridCellStyle("A-TL");
    expect(tlStyle.backgroundImage).toContain(STORY_ASSETS.gridA);
    expect(tlStyle.backgroundPosition).toBe("0% 0%");
  });

  it("defines 7 9x9 pixel icons with exact palette and valid characters", () => {
    expect(HERO_HEADLINE_TEXT).toBe("Ăn Gì Hôm Nay");
    expect(PIXEL_ICON_PALETTE).toEqual({
      k: "#1F2430",
      b: "#7DA3BB",
      w: "#FFFFFF",
      p: "#DDAD95",
    });
    expect(PIXEL_ICONS).toHaveLength(7);
    for (const icon of PIXEL_ICONS) {
      expect(icon.rows).toHaveLength(9);
      for (const row of icon.rows) {
        expect(row).toHaveLength(9);
        expect(row).toMatch(/^[.kbwp]{9}$/);
      }
    }
  });
});

describe("storyMath scaling, choreography, inertia, plane flight, morph, and sky portal", () => {
  it("computes scaling tokens for desktop, portrait mobile, landscape phone, and 0x0 fallback", () => {
    const desktop = computeScalingTokens(1440, 900);
    expect(desktop.isMobile).toBe(false);
    expect(desktop.W).toBe(1440);
    expect(desktop.H).toBe(900);
    expect(desktop.n).toBe(1);
    expect(desktop.hfs).toBeCloseTo(1440 * 0.072, 2);
    expect(desktop.ic).toBeCloseTo(desktop.hfs * 0.62, 2);
    expect(desktop.cw).toBeCloseTo(218, 2);

    const mobile = computeScalingTokens(375, 812);
    expect(mobile.isMobile).toBe(true);
    expect(mobile.n).toBeCloseTo(375 / 560, 4);
    expect(mobile.cw).toBeCloseTo(375 * 0.3, 2);

    const landscapePhone = computeScalingTokens(812, 375);
    expect(landscapePhone.isMobile).toBe(false);

    const zeroFallback = computeScalingTokens(0, 0);
    expect(zeroFallback.W).toBe(1440);
    expect(zeroFallback.H).toBe(900);
    expect(Number.isNaN(zeroFallback.hfs)).toBe(false);
    expect(Number.isNaN(zeroFallback.cw)).toBe(false);

    const el = document.createElement("div");
    applyScalingTokensToRoot(1440, 900, el);
    expect(el.style.getPropertyValue("--u")).toBe("1px");
    expect(el.style.getPropertyValue("--cw")).toBe("218");
    expect(el.style.getPropertyValue("--hfs")).toContain("px");
  });

  it("transitions cards through Fan -> Scatter -> 12-Card Pile -> Wheel -> 3-slot rotation", () => {
    const tokens = computeScalingTokens(1440, 900);
    const step = computeAngularStepDeg(tokens.cw, 900);
    expect(step).toBeGreaterThan(10);

    // At p=0: cards 0..5 visible in fan, cards 6..11 hidden below
    const fan0 = computeTargetCardPose(0, 0, tokens);
    const expectedFan0 = computeFanPose(0, tokens);
    expect(fan0).toEqual(expectedFan0);
    expect(fan0.opacity).toBe(1);
    const fan6 = computeTargetCardPose(6, 0, tokens);
    expect(fan6.opacity).toBe(0);
    expect(fan6.y).toBeCloseTo(tokens.H * 1.4, 1);

    // At p=0.085: cards 0..5 at Scatter positions
    const scatter0 = computeTargetCardPose(0, 0.085, tokens);
    expect(scatter0).toEqual(computeScatterPose(0, tokens));
    expect(scatter0.x).toBeCloseTo(1440 * 0.08, 2);
    expect(scatter0.y).toBeCloseTo(900 * 0.46, 2);
    expect(scatter0.rot).toBe(-20);

    // At p=0.31: all 12 cards gathered in Pile
    for (let i = 0; i < 12; i++) {
      const pilePose = computeTargetCardPose(i, 0.31, tokens);
      expect(pilePose).toEqual(computePilePose(i, tokens));
      expect(pilePose.opacity).toBe(1);
    }

    // At p=0.41: cards form initial Wheel(0)
    const wheelStart0 = computeTargetCardPose(0, 0.41, tokens);
    expect(wheelStart0).toEqual(computeWheelPose(0, 0, tokens));

    // At p=0.57: wheel rotates 3 slots right-to-left (slot index shifts by -3)
    const wheelEnd3 = computeTargetCardPose(3, 0.57, tokens);
    expect(wheelEnd3.x).toBeCloseTo(wheelStart0.x, 2);
    expect(wheelEnd3.y).toBeCloseTo(wheelStart0.y, 2);
    expect(wheelEnd3.rot).toBeCloseTo(wheelStart0.rot, 2);
  });

  it("computes per-card inertia and settled threshold accurately", () => {
    const current: CardPose[] = [
      { x: 100, y: 200, rot: 0, scale: 1, opacity: 1 },
      { x: 500, y: 900, rot: 0, scale: 1, opacity: 0 },
    ];
    const target: CardPose[] = [
      { x: 105, y: 200, rot: 0.2, scale: 1, opacity: 1 },
      { x: 550, y: 950, rot: 12, scale: 1, opacity: 0 },
    ];

    // Visible card 0 differs by 5px (> 3px) -> not settled
    expect(areCardsSettled(current, target)).toBe(false);

    // Card 0 differs by 2px and 1.5° (> 1°) -> not settled
    const rotTarget: CardPose[] = [
      { x: 102, y: 200, rot: 1.5, scale: 1, opacity: 1 },
      target[1],
    ];
    expect(areCardsSettled(current, rotTarget)).toBe(false);

    // Move closer within 3px / 1deg; invisible card 1 ignored
    const closeTarget: CardPose[] = [
      { x: 102.5, y: 201, rot: 0.8, scale: 1, opacity: 1 },
      target[1],
    ];
    expect(areCardsSettled(current, closeTarget)).toBe(true);

    // stepCardInertia advances toward target monotonically
    const stepped = stepCardInertia(current[0], target[0], 0, 16.67);
    expect(stepped.x).toBeGreaterThan(100);
    expect(stepped.x).toBeLessThan(105);
  });

  it("evaluates Catmull-Rom paper plane flight and pixel-icon-to-headline morph", () => {
    expect(evaluatePlaneFlight(0.2, 1440, 900).visible).toBe(false);

    const mid = evaluatePlaneFlight(0.8, 1440, 900);
    expect(mid.visible).toBe(true);
    expect(mid.opacity).toBe(1);
    expect(mid.x).toBeCloseTo(1440 * 0.31, 0);
    expect(mid.y).toBeCloseTo(900 * 0.44, 0);

    const landing = evaluatePlaneFlight(1.27, 1440, 900);
    expect(landing.visible).toBe(true);
    expect(landing.scale).toBeCloseTo(1, 2);

    const fadeOut = evaluatePlaneFlight(1.3, 1440, 900);
    expect(fadeOut.scale).toBeLessThan(1);
    expect(fadeOut.scale).toBeGreaterThan(0.6);
    expect(fadeOut.opacity).toBeLessThan(1);
    expect(fadeOut.opacity).toBeGreaterThan(0);

    expect(evaluatePlaneFlight(1.4, 1440, 900).visible).toBe(false);

    const preMorph = computeMorphState(1.5);
    expect(preMorph.revealedCount).toBe(0);
    expect(preMorph.iconsRemaining).toBe(7);

    const midMorph = computeMorphState(3.1);
    expect(midMorph.revealedCount).toBeGreaterThan(0);
    expect(midMorph.revealedCount).toBeLessThan(HERO_HEADLINE_TEXT.length);
    expect(midMorph.iconsRemaining).toBeGreaterThan(0);
    expect(midMorph.iconsRemaining).toBeLessThanOrEqual(7);

    const doneMorph = computeMorphState(5.25);
    expect(doneMorph.revealedCount).toBe(HERO_HEADLINE_TEXT.length);
    expect(doneMorph.iconsRemaining).toBe(0);
    expect(doneMorph.activeLetterWipe).toBe(1);
    expect(doneMorph.didConsumeIconThisStep).toBe(false);
    expect(doneMorph.squashingIconIndex).toBeNull();
  });

  it("consumes each of the 7 pixel icons monotonically once across the 13 character steps without popping back", () => {
    const startSec = 1.9;
    const stepSec = 0.22;
    const totalSteps = Array.from(HERO_HEADLINE_TEXT).length;
    const consumedOrder: number[] = [];
    let lastIconsRemaining = 7;

    for (let stepIdx = 0; stepIdx < totalSteps; stepIdx++) {
      const sampleT = startSec + (stepIdx + 0.2) * stepSec;
      const state = computeMorphState(sampleT, HERO_HEADLINE_TEXT);

      expect(state.iconsRemaining).toBeLessThanOrEqual(lastIconsRemaining);
      lastIconsRemaining = state.iconsRemaining;

      if (state.didConsumeIconThisStep) {
        expect(state.squashingIconIndex).not.toBeNull();
        expect(state.activeSquashProgress).toBeGreaterThan(0);
        consumedOrder.push(state.squashingIconIndex!);
      } else {
        expect(state.squashingIconIndex).toBeNull();
        expect(state.activeSquashProgress).toBe(0);
      }
    }

    expect(consumedOrder).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("gates camera lens zoom until skyGateProgress >= 0.9 and zooms 1 + q^2 * 28 when full", () => {
    const gated = computeCameraAndSkyState(0.93, 0.85, 1.0, 1);
    expect(gated.cameraScale).toBe(1);
    expect(gated.blackoutOpacity).toBe(0);
    expect(gated.isDarkNav).toBe(false);

    const p = 0.93;
    const zoomed = computeCameraAndSkyState(p, 1, 1.0, 1);
    const q = Math.pow((p - 0.88) / 0.09, 1.6);
    expect(zoomed.cameraScale).toBeCloseTo(1 + q * q * 28, 3);
    expect(zoomed.plateScale).toBeCloseTo(1, 3);
    expect(zoomed.skyRadiusPx).toBeCloseTo(0, 3);

    const darkEnd = computeCameraAndSkyState(0.99, 1, 2.0, 1);
    expect(darkEnd.blackoutOpacity).toBe(1);
    expect(darkEnd.isDarkNav).toBe(true);

    const desktopClosed = computeCameraAndSkyState(0.65, 0, 0, 1);
    expect(desktopClosed.skyWindowInset).toBe("inset(28.00% 41.50% 52.00% 41.50% round 14.00px)");

    const mobileClosed = computeCameraAndSkyState(0.65, 0, 0, 1, true);
    expect(mobileClosed.skyWindowInset).toBe("inset(36.00% 29.00% 48.00% 29.00% round 14.00px)");
  });

  it("computes continuous right-to-left rotating wheel slot poses and entrance deal lift", () => {
    const tokens = computeScalingTokens(1440, 900);

    // At rotSlots = 0, dealProgress = 1, cards 5 and 6 flank the top-center of the 12-slot wheel arc
    const slot5 = computeContinuousWheelSlotPose(5, 12, 0, 1, tokens);
    const slot6 = computeContinuousWheelSlotPose(6, 12, 0, 1, tokens);
    expect(slot5.x).toBeLessThan(tokens.W * 0.5);
    expect(slot6.x).toBeGreaterThan(tokens.W * 0.5);
    expect(slot5.rot).toBeLessThan(0);
    expect(slot6.rot).toBeGreaterThan(0);
    expect(slot5.y).toBeCloseTo(slot6.y, 3);
    expect(slot5.opacity).toBe(1);
    expect(slot6.opacity).toBe(1);

    // As rotSlots decreases (right-to-left continuous rotation), cards near the top of the arc move right-to-left (x decreases)
    const slot6Rotated = computeContinuousWheelSlotPose(6, 12, -0.5, 1, tokens);
    expect(slot6Rotated.x).toBeLessThan(slot6.x);
    expect(slot6Rotated.rot).toBeLessThan(slot6.rot);

    // Full 1-slot right-to-left rotation shifts card 6 into card 5's previous slot
    const slot6MinusOne = computeContinuousWheelSlotPose(6, 12, -1, 1, tokens);
    expect(slot6MinusOne.x).toBeCloseTo(slot5.x, 3);
    expect(slot6MinusOne.y).toBeCloseTo(slot5.y, 3);
    expect(slot6MinusOne.rot).toBeCloseTo(slot5.rot, 3);

    // Fan-In Deal progress 0 -> 1 lifts cards upward from below the arc
    const undealt5 = computeContinuousWheelSlotPose(5, 12, 0, 0, tokens);
    expect(undealt5.y).toBeGreaterThan(slot5.y + tokens.H * 0.3);
    expect(undealt5.opacity).toBe(0);

    // Works for 6-slot deck and mobile tokens, wrapping across 12 virtual slots so wrap seam stays outside ±62° (opacity === 0)
    const mobileTokens = computeScalingTokens(375, 812);
    const mobileMid = computeContinuousWheelSlotPose(2, 6, 0, 1, mobileTokens);
    expect(mobileMid.x).toBeLessThan(mobileTokens.W * 0.5);
    expect(mobileMid.opacity).toBe(1);

    const wrapEdge6 = computeContinuousWheelSlotPose(0, 6, 0, 1, tokens);
    expect(Math.abs(wrapEdge6.rot)).toBeGreaterThan(62);
    expect(wrapEdge6.opacity).toBe(0);
  });
});
