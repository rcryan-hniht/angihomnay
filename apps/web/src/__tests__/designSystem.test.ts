import { describe, it, expect } from "vitest";
import indexHtml from "../../index.html?raw";
import stylesCss from "../styles.css?raw";

describe("Tidewell scroll-story + 6-card 3D Gacha design system", () => {
  it("index.html loads Inter variable font, Instrument Sans, and Be Vietnam Pro with Google Fonts preconnect", () => {
    expect(indexHtml).toContain('rel="preconnect" href="https://fonts.googleapis.com"');
    expect(indexHtml).toContain('rel="preconnect" href="https://fonts.gstatic.com" crossorigin');
    expect(indexHtml).toContain("Inter:wght@100..900");
    expect(indexHtml).toContain("Instrument+Sans");
    expect(indexHtml).toContain("Be+Vietnam+Pro");
    expect(indexHtml).toContain("AnGiHomNay");
    expect(indexHtml).toContain("Chọn món Cần Thơ");
  });

  it("defines Tidewell shell-pink light mode on :root and obsidian dark mode on [data-theme='dark']", () => {
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--bg:\s*#f1ecea\s*;/i);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--ink:\s*#1f2430\s*;/i);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--dark:\s*#12141b\s*;/i);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--sky1:\s*#c0c9d9\s*;/i);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--sky2:\s*#efcebe\s*;/i);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--peach:\s*#ddad95\s*;/i);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--lavender:\s*#b0aec6\s*;/i);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--harbour-blue:\s*#7da3bb\s*;/i);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--sand:\s*#ebc9ae\s*;/i);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--ice:\s*#bad9e6\s*;/i);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--rarity-legendary:\s*#f59e0b\s*;/i);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--rarity-epic:\s*#a855f7\s*;/i);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--rarity-rare:\s*#38bdf8\s*;/i);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--rarity-common:\s*#34d399\s*;/i);

    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--ground:\s*#f1ecea\s*;/i);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--text:\s*#1f2430\s*;/i);
    expect(stylesCss).toContain(':root[data-theme="light"]');
    expect(stylesCss).toMatch(/:root\[data-theme="dark"\]\s*\{[^}]*--ground:\s*#12141b\s*;/i);
  });

  it("contains zero CSS gradients and zero transition: all", () => {
    expect(stylesCss).not.toMatch(/(linear|radial|conic)-gradient\(/i);
    expect(stylesCss).not.toMatch(/transition\s*:\s*all\b/i);
  });

  it("defines all required Gacha workspace and Tidewell scroll-story classes", () => {
    const requiredSelectors = [
      ".navbar",
      ".navbar-inner",
      ".nav-brand",
      ".nav-links",
      ".nav-link",
      '.nav-link[aria-current="page"]',
      ".nav-count",
      ".theme-icon-btn",
      ".app-container",
      ".page-head",
      ".page-sub",
      ".toast-banner",
      ".filter-bar",
      ".filter-controls",
      ".btn",
      ".btn-primary",
      ".btn-outline",
      ".btn-success",
      ".btn-sm",
      ".input",
      ".select",
      ".field",
      ".tabular-nums",
      ".stage",
      ".stage-meta",
      ".algo-pill",
      ".stage-actions",
      ".cards-grid",
      ".cards-grid.has-focused-card",
      ".gacha-card-slot",
      ".is-facedown",
      ".is-focused",
      ".is-revealed",
      ".gacha-card-inner",
      ".card-face",
      ".card-back",
      ".card-back-top",
      ".card-back-center",
      ".card-back-sub",
      ".card-back-foot",
      ".card-front",
      ".corner-hint-dot",
      ".peel-corner-flap",
      ".card-back-emblem",
      ".card-back-slot",
      ".card-back-title",
      ".card-back-hint",
      ".paper-peel-sheet",
      ".diagonal-slash",
      ".skin-header",
      ".rarity-pill",
      ".rarity-legendary",
      ".rarity-epic",
      ".rarity-rare",
      ".rarity-common",
      ".discount-ribbon",
      ".place-title",
      ".dish-sub",
      ".price-row",
      ".price-main",
      ".inline-edit-box",
      ".inline-row",
      ".inline-input",
      ".card-actions",
      ".inline-icon",
      ".stack-lg",
      ".panel",
      ".panel-head",
      ".crawler-form",
      ".manual-form-grid",
      ".places-grid",
      ".place-card",
      ".place-card-head",
      ".place-card-meta",
      ".place-card-note",
      ".pill",
      ".pill-pos",
      ".pill-warn",
      ".pill-neutral",
      ".empty-state",
      // Tidewell scroll-story selectors
      ".story-section",
      ".story-hero",
      ".hero-headline-holder",
      ".hero-char",
      ".hero-icons-layer",
      ".paper-plane-sprite",
      ".pinned-stage",
      ".process-block",
      ".process-chip",
      ".story-cards-layer",
      ".story-card",
      ".story-card-meta",
      ".sky-panel",
      ".sky-plate",
      ".sky-video",
      ".sky-camera",
      ".sky-words-tl",
      ".sky-words-br",
      ".blackout-layer",
      ".manifesto-section",
      ".manifesto-stage",
      ".manifesto-track",
      ".manifesto-intro",
      ".manifesto-word",
      ".manifesto-char",
      ".manifesto-sticker",
      ".manifesto-sticker-lg",
      ".manifesto-trinket",
      ".card-art-banner",
      // Single-page Chrome Hearts wheel, hero morph & press-flip selectors
      ".single-page-shell",
      ".wheel-center-block",
      ".hero-morph-h1",
      ".hero-morph-plane",
      ".wheel-stage",
      ".wheel-arc-slot",
      ".is-pressing",
      ".is-ghost",
      ".popped-card-overlay",
      ".ch-card-back-svg",
      ".ch-center-medallion",
    ];

    for (const selector of requiredSelectors) {
      expect(stylesCss).toContain(selector);
    }
  });

  it("uses overflow-x: clip instead of overflow-x: hidden so sticky navbar stays pinned on mobile", () => {
    expect(stylesCss).not.toMatch(/overflow-x\s*:\s*hidden/i);
    expect(stylesCss).toContain("overflow-x: clip;");
  });

  it("sets body font-weight: 500 baseline, refined roll pill filter bar, and reduced-motion/focus polish", () => {
    expect(stylesCss).toMatch(/html,\s*body,\s*#root\s*\{[^}]*font-weight:\s*500\s*;/);
    expect(stylesCss).toMatch(/\.story-card-meta\s*\{[^}]*font-variant-numeric:\s*tabular-nums\s*;/);
    expect(stylesCss).toMatch(/\.gacha-card-slot\s*\{[^}]*height:\s*468px\s*;/);
    expect(stylesCss).toMatch(/\.card-art-banner\s*\{[^}]*height:\s*68px\s*;/);
    expect(stylesCss).toMatch(/\.process-cta\s*\{[^}]*min-height:\s*38px\s*;/);
    expect(stylesCss).toMatch(/\.nav-story-link\s*\{[^}]*white-space:\s*nowrap\s*;/);
    expect(stylesCss).toMatch(/\.nav-cta-pill\s*\{[^}]*background-color:\s*var\(--primary\)\s*;/);
    expect(stylesCss).toMatch(/\.single-page-shell\.is-roll-tab\s+\.stage\s*\{[^}]*position:\s*static\s*;/);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*color-scheme:\s*light\s*;/i);
    expect(stylesCss).toMatch(/:root[^{]*\{[^}]*--filter-bar-bg:\s*rgba\(250,\s*247,\s*245,\s*0\.78\)\s*;/i);
    expect(stylesCss).toMatch(/:root\[data-theme="dark"\]\s*\{[^}]*color-scheme:\s*dark\s*;/i);
    expect(stylesCss).toMatch(/:root\[data-theme="dark"\]\s*\{[^}]*--filter-bar-bg:\s*rgba\(32,\s*36,\s*48,\s*0\.78\)\s*;/i);
    expect(stylesCss).toMatch(/\.single-page-shell\.is-roll-tab\s+\.filter-bar\s*\{[^}]*background-color:\s*var\(--filter-bar-bg\)\s*;/);
    expect(stylesCss).toMatch(/\.single-page-shell\.is-roll-tab\s+\.filter-bar\s*\{[^}]*backdrop-filter:\s*blur\(12px\)\s*;/);
    expect(stylesCss).toMatch(/\.single-page-shell\.is-roll-tab\s+\.filter-bar\s*\{[^}]*border-radius:\s*999px\s*;/);
    expect(stylesCss).toMatch(/\.single-page-shell\.is-roll-tab\s+\.filter-controls\s+\.select\s+option\s*\{[^}]*background-color:\s*var\(--raised\)\s*;[^}]*color:\s*var\(--text\)\s*;/);
    expect(stylesCss).toMatch(/\.hero-morph-plane\s*\{[^}]*position:\s*fixed\s*;[^}]*z-index:\s*15\s*;/);
    expect(stylesCss).toMatch(/\.wheel-stage\s+\.wheel-arc-slot\.is-companion:focus-visible\s*\{\s*outline:\s*none\s*;/);
    expect(stylesCss).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*\.card-back[\s\S]*\}/);
    expect(stylesCss).toMatch(/\.wheel-stage\s+\.gacha-card-slot\.is-facedown[^{]*\{[^}]*min-height:\s*0\s*;/);
    expect(stylesCss).toMatch(/\.wheel-stage\s+\.gacha-card-slot\.is-revealed\.is-popped-center\s*\{[^}]*min-height:\s*0\s*;/);
  });
});
