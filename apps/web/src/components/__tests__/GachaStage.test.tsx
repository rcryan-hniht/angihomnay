import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GachaStage } from "../GachaStage";
import type { DrawnCard, PlaceItem, RarityTier } from "../../types";

function makePlace(slot: number, overrides: Partial<PlaceItem> = {}): PlaceItem {
  const rarities: RarityTier[] = ["common", "rare", "epic", "legendary", "common", "rare"];
  const rarity = rarities[(slot - 1) % rarities.length];
  return {
    id: `place-${slot}`,
    name: `Quán Ngon Cần Thơ ${slot}`,
    dish_name: `Bún mắm ${slot}`,
    dish_category: "bún",
    city: "Cần Thơ",
    district: "Ninh Kiều",
    address: `${slot}0 Đường 3/2`,
    rating: 4.5 + (slot % 4) * 0.1,
    review_count: 80 + slot * 10,
    reference_price: 35000 + slot * 5000,
    effective_price: 35000 + slot * 5000,
    discount_percent: slot === 4 ? 15 : 0,
    user_note: slot === 1 ? "Ít cay" : "",
    is_favorite: slot === 2,
    meal_times: ["trua", "toi"],
    google_maps_url: `https://maps.google.com/?q=cantho-${slot}`,
    source: "seed_can_tho",
    rarity,
    skin_name: `Lớp ${rarity}`,
    is_locked_3d: false,
    updated_at: "2026-11-21T00:00:00Z",
    ...overrides,
  };
}

function makeDeck(): DrawnCard[] {
  const rarities: RarityTier[] = ["common", "rare", "epic", "legendary", "common", "rare"];
  return [1, 2, 3, 4, 5, 6].map((slot) => {
    const rarity = rarities[slot - 1];
    const place = makePlace(slot, {
      rarity,
      place_type: slot === 4 ? "Quán nhậu" : undefined,
    });
    return {
      slot,
      place,
      rarity,
      skin_name: `Lớp ${rarity}`,
      corner_glow_hex: "#1b6e66",
      discount_badge: slot === 4 ? "Giảm 15%" : "Chuẩn vị",
      selection_weight: 1,
    };
  });
}

describe("GachaStage", () => {
  const baseProps = {
    cards: makeDeck(),
    revealedSlots: [] as number[],
    committedPlaceId: null as string | null,
    excludedLockedCount: 2,
    totalEligiblePool: 18,
    algorithmNote: "Efraimidis-Spirakis · Không lặp món trong 72 giờ",
    isLoading: false,
    onFlipCard: vi.fn(),
    onRevealRemaining: vi.fn(),
    onRedraw: vi.fn(),
    onSavePriceAndNote: vi.fn().mockResolvedValue(undefined),
    onCommitChoice: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("renders 6 primary face-down cards + 6 clickable companion wheel cards without emoji, rarity spoilers, or .stage-meta clutter", () => {
    const { container } = render(<GachaStage {...baseProps} />);

    // .stage-meta jargon bar and duplicate redraw/reveal buttons must NOT be rendered
    expect(container.querySelector(".stage-meta")).toBeNull();
    expect(container.querySelector(".algo-pill")).toBeNull();
    const text = container.textContent ?? "";
    expect(text).not.toContain("Efraimidis-Spirakis");
    expect(text).not.toContain("Tráo 6 Thẻ Mới");
    expect(text).not.toContain("Lật xem");
    expect(text).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    const slots = container.querySelectorAll(".gacha-card-slot");
    expect(slots).toHaveLength(6);

    // Companion wheel cards complete the 12-card wheel and are clickable (not .is-filler)
    expect(container.querySelectorAll(".wheel-arc-slot.is-filler")).toHaveLength(0);
    const companions = container.querySelectorAll(".wheel-arc-slot.is-companion");
    expect(companions).toHaveLength(6);

    companions.forEach((compEl, offset) => {
      const wheelIdx = 6 + offset;
      expect(compEl).toHaveAttribute("role", "button");
      expect(compEl).toHaveAttribute("tabindex", "0");
      expect(compEl).toHaveAttribute("aria-label", `Chọn thẻ vòng xoay ${wheelIdx + 1}`);
      expect(compEl).toHaveAttribute("data-testid", `wheel-companion-${wheelIdx}`);
      expect((compEl as HTMLElement).style.pointerEvents).not.toBe("none");
      expect(compEl.querySelector(".wheel-companion-inner")).not.toBeNull();
    });

    const grid = container.querySelector(".cards-grid");
    expect(grid).not.toBeNull();
    expect(grid).not.toHaveClass("has-focused-card");

    slots.forEach((slotEl, idx) => {
      const slotNum = idx + 1;
      expect(slotEl).toHaveClass("is-facedown");
      expect(slotEl).not.toHaveClass("is-focused");
      expect(slotEl).not.toHaveClass("is-pressing");
      expect(slotEl.getAttribute("style") ?? "").not.toContain("--rarity-glow");
      expect(slotEl.getAttribute("style") ?? "").toContain(
        `--rarity-dot: var(--rarity-${baseProps.cards[idx].rarity})`,
      );
      expect(slotEl.querySelector(".corner-glow")).toBeNull();

      const back = slotEl.querySelector(".card-back") as HTMLElement;
      expect(back).not.toBeNull();
      expect(back).toHaveAttribute("aria-label", `Chọn thẻ số ${slotNum}`);
      expect(back.querySelector(".corner-hint-dot")).not.toBeNull();
      expect(back.querySelector(".peel-corner-flap")).not.toBeNull();

      const emblemSvg = back.querySelector(".card-back-emblem svg");
      expect(emblemSvg).not.toBeNull();
      expect(emblemSvg).toHaveAttribute("aria-hidden", "true");

      const backText = back.textContent ?? "";
      expect(backText).toContain(`Thẻ ${slotNum}`);
      expect(backText).not.toContain(`0${slotNum}`);
      expect(backText).toContain("Ăn gì hôm nay?");
      expect(backText.toLowerCase()).not.toMatch(/common|rare|epic|legendary/);
    });
  });

  it("triggers 1-click press-down (.is-pressing for 170ms) then calls onFlipCard and pops card up without requiring a second click", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const onFlipCard = vi.fn();
    const { container, rerender } = render(
      <GachaStage {...baseProps} onFlipCard={onFlipCard} />,
    );

    const slots = container.querySelectorAll(".gacha-card-slot");
    const card2 = screen.getByRole("button", { name: "Chọn thẻ số 2" });

    // Single click immediately enters .is-pressing without calling onFlipCard yet
    fireEvent.click(card2);
    expect(slots[1]).toHaveClass("is-pressing");
    expect(slots[1]).not.toHaveClass("is-focused");
    expect(onFlipCard).not.toHaveBeenCalled();

    // Clicking another card while pressing is guarded
    const card4 = screen.getByRole("button", { name: "Chọn thẻ số 4" });
    fireEvent.click(card4);
    expect(slots[3]).not.toHaveClass("is-pressing");

    // Still pressing just before 170ms
    act(() => {
      vi.advanceTimersByTime(169);
    });
    expect(slots[1]).toHaveClass("is-pressing");
    expect(onFlipCard).not.toHaveBeenCalled();

    // At 170ms: pressing clears and onFlipCard(2) fires once
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(slots[1]).not.toHaveClass("is-pressing");
    expect(onFlipCard).toHaveBeenCalledTimes(1);
    expect(onFlipCard).toHaveBeenCalledWith(2);

    // Parent reveals slot 2 -> becomes popped center card
    rerender(
      <GachaStage {...baseProps} revealedSlots={[2]} onFlipCard={onFlipCard} />,
    );
    expect(slots[1]).toHaveClass("is-revealed", "is-popped-center");
  });

  it("supports single Enter and single Space press-down (170ms) to open primary wheel cards", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const onFlipCard = vi.fn();
    const { container } = render(<GachaStage {...baseProps} onFlipCard={onFlipCard} />);

    const slots = container.querySelectorAll(".gacha-card-slot");

    // Single Enter on card #1
    const card1 = screen.getByRole("button", { name: "Chọn thẻ số 1" });
    card1.focus();
    fireEvent.keyDown(card1, { key: "Enter" });
    expect(slots[0]).toHaveClass("is-pressing");
    expect(onFlipCard).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(170);
    });
    expect(slots[0]).not.toHaveClass("is-pressing");
    expect(onFlipCard).toHaveBeenCalledTimes(1);
    expect(onFlipCard).toHaveBeenCalledWith(1);

    // Single Space on card #3
    const card3 = screen.getByRole("button", { name: "Chọn thẻ số 3" });
    card3.focus();
    fireEvent.keyDown(card3, { key: " " });
    expect(slots[2]).toHaveClass("is-pressing");
    expect(onFlipCard).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(170);
    });
    expect(slots[2]).not.toHaveClass("is-pressing");
    expect(onFlipCard).toHaveBeenCalledTimes(2);
    expect(onFlipCard).toHaveBeenLastCalledWith(3);
  });

  it("makes all companion wheel cards (slots 6..11) 1-click press-down to open mapped or first unrevealed card", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const onFlipCard = vi.fn();
    const { container, rerender } = render(
      <GachaStage {...baseProps} onFlipCard={onFlipCard} />,
    );

    const primarySlots = container.querySelectorAll(".gacha-card-slot");
    const companion6 = screen.getByTestId("wheel-companion-6");

    // Companion index 6 maps to cards[6 % 6] = slot 1
    fireEvent.click(companion6);
    expect(companion6).toHaveClass("is-pressing");
    expect(primarySlots[0]).not.toHaveClass("is-pressing");
    expect(onFlipCard).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(170);
    });
    expect(companion6).not.toHaveClass("is-pressing");
    expect(onFlipCard).toHaveBeenCalledTimes(1);
    expect(onFlipCard).toHaveBeenCalledWith(1);

    // When slot 1 is already revealed, clicking companion 6 prefers first unrevealed card (slot 2)
    rerender(
      <GachaStage {...baseProps} revealedSlots={[1]} onFlipCard={onFlipCard} />,
    );
    fireEvent.click(companion6);
    expect(companion6).toHaveClass("is-pressing");

    act(() => {
      vi.advanceTimersByTime(170);
    });
    expect(companion6).not.toHaveClass("is-pressing");
    expect(onFlipCard).toHaveBeenCalledTimes(2);
    expect(onFlipCard).toHaveBeenLastCalledWith(2);

    // Keyboard activation (Enter) on companion index 11 maps to cards[11 % 6] = slot 6
    const companion11 = screen.getByTestId("wheel-companion-11");
    fireEvent.keyDown(companion11, { key: "Enter" });
    expect(companion11).toHaveClass("is-pressing");

    act(() => {
      vi.advanceTimersByTime(170);
    });
    expect(companion11).not.toHaveClass("is-pressing");
    expect(onFlipCard).toHaveBeenCalledTimes(3);
    expect(onFlipCard).toHaveBeenLastCalledWith(6);
  });

  it("cancels pending press timer and clears pressing state when cards change on redraw", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const onFlipCard = vi.fn();
    const { container, rerender } = render(
      <GachaStage {...baseProps} onFlipCard={onFlipCard} />,
    );

    const card3 = screen.getByRole("button", { name: "Chọn thẻ số 3" });
    fireEvent.click(card3);
    expect(container.querySelectorAll(".gacha-card-slot")[2]).toHaveClass("is-pressing");

    // Redraw with new deck before 170ms elapses
    rerender(
      <GachaStage
        {...baseProps}
        cards={makeDeck().map((c) => ({
          ...c,
          place: { ...c.place, id: `redraw-${c.place.id}` },
        }))}
        revealedSlots={[]}
        onFlipCard={onFlipCard}
      />,
    );
    expect(container.querySelectorAll(".is-pressing")).toHaveLength(0);

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(onFlipCard).not.toHaveBeenCalled();
  });

  it("renders revealed card front with SVG icons, inline price/note editing, favorite toggle, commit, and Maps link", async () => {
    const user = userEvent.setup();
    const onSavePriceAndNote = vi.fn().mockResolvedValue(undefined);
    const onCommitChoice = vi.fn().mockResolvedValue(undefined);

    const { container, rerender } = render(
      <GachaStage
        {...baseProps}
        revealedSlots={[4]}
        onSavePriceAndNote={onSavePriceAndNote}
        onCommitChoice={onCommitChoice}
      />,
    );

    const slots = container.querySelectorAll(".gacha-card-slot");
    const revealedSlot = slots[3] as HTMLElement;
    expect(revealedSlot).toHaveClass("is-revealed");
    expect(revealedSlot).not.toHaveClass("is-focused");
    expect(revealedSlot.querySelector(".paper-peel-sheet")).not.toBeNull();
    expect(revealedSlot.querySelector(".diagonal-slash")).not.toBeNull();

    const front = revealedSlot.querySelector(".card-front") as HTMLElement;
    expect(front).toHaveAttribute("aria-hidden", "false");
    expect(front.textContent ?? "").not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    // Painterly 2x2 quadrant art banner at the top of the revealed card front
    const artBanner = within(front).getByTestId("card-art-banner-4");
    expect(artBanner).toHaveClass("card-art-banner");
    expect(artBanner).toHaveAttribute("aria-hidden", "true");
    expect(artBanner.getAttribute("style") ?? "").toContain("images.higgs.ai");
    expect(artBanner.getAttribute("style") ?? "").toContain("200% 200%");

    expect(within(front).getByText("legendary")).toHaveClass("rarity-pill", "rarity-legendary");
    expect(within(front).getByText("Giảm 15%")).toHaveClass("discount-ribbon");
    expect(within(front).getByText("Quán Ngon Cần Thơ 4")).toBeInTheDocument();
    expect(within(front).getByText(/Bún mắm 4/)).toBeInTheDocument();
    expect(within(front).getByText(/Quán nhậu/)).toBeInTheDocument();
    expect(within(front).getByText(/Ninh Kiều/)).toBeInTheDocument();
    expect(within(front).getByText(/4\.5/)).toBeInTheDocument();
    expect(within(front).getByText(/55\.000 đ/)).toBeInTheDocument();

    // Star and favorite SVG icons use aria-hidden="true"
    const frontSvgs = front.querySelectorAll("svg");
    expect(frontSvgs.length).toBeGreaterThanOrEqual(2);
    frontSvgs.forEach((svg) => expect(svg).toHaveAttribute("aria-hidden", "true"));

    // Edit price & note and click Lưu
    const priceInput = within(front).getByLabelText("Giá tự nhập");
    const noteInput = within(front).getByLabelText("Ghi chú cá nhân");
    await user.clear(priceInput);
    await user.type(priceInput, "42000");
    await user.clear(noteInput);
    await user.type(noteInput, "Thêm chả cá");
    await user.click(within(front).getByRole("button", { name: "Lưu" }));

    expect(onSavePriceAndNote).toHaveBeenCalledWith("place-4", 42000, "Thêm chả cá", false);

    // Toggle favorite
    await user.click(within(front).getByRole("button", { name: /Lưu ruột/i }));
    expect(onSavePriceAndNote).toHaveBeenLastCalledWith("place-4", 42000, "Thêm chả cá", true);

    // Commit choice
    const commitBtn = within(front).getByRole("button", { name: "Chốt ăn món này" });
    expect(commitBtn).toHaveClass("btn-primary");
    await user.click(commitBtn);
    expect(onCommitChoice).toHaveBeenCalledWith("place-4", 42000, "Thêm chả cá");

    // Maps link
    const mapsLink = within(front).getByRole("link", { name: "Maps" });
    expect(mapsLink).toHaveAttribute("href", "https://maps.google.com/?q=cantho-4");

    // Committed state switches button style & label
    rerender(
      <GachaStage
        {...baseProps}
        revealedSlots={[4]}
        committedPlaceId="place-4"
        onSavePriceAndNote={onSavePriceAndNote}
        onCommitChoice={onCommitChoice}
      />,
    );
    const committedBtn = within(front).getByRole("button", { name: "Đã chốt · Khóa 3 ngày" });
    expect(committedBtn).toHaveClass("btn-success");
  });

  it("clears priceDrafts and noteDrafts on redraw and enforces positive integer price parsing", async () => {
    const user = userEvent.setup();
    const onSavePriceAndNote = vi.fn().mockResolvedValue(undefined);
    const onCommitChoice = vi.fn().mockResolvedValue(undefined);

    const { container, rerender } = render(
      <GachaStage
        {...baseProps}
        revealedSlots={[1]}
        onSavePriceAndNote={onSavePriceAndNote}
        onCommitChoice={onCommitChoice}
      />,
    );

    const front = container.querySelectorAll(".gacha-card-slot")[0].querySelector(".card-front") as HTMLElement;
    const priceInput = within(front).getByLabelText("Giá tự nhập");
    const noteInput = within(front).getByLabelText("Ghi chú cá nhân");
    expect(priceInput).toHaveAttribute("min", "1");

    // Enter invalid 0 price -> onSavePriceAndNote gets undefined, onCommitChoice falls back to effective_price
    await user.clear(priceInput);
    await user.type(priceInput, "0");
    await user.clear(noteInput);
    await user.type(noteInput, "Ghi chú nháp cũ");
    await user.click(within(front).getByRole("button", { name: "Lưu" }));
    expect(onSavePriceAndNote).toHaveBeenCalledWith("place-1", undefined, "Ghi chú nháp cũ", false);

    await user.click(within(front).getByRole("button", { name: "Chốt ăn món này" }));
    expect(onCommitChoice).toHaveBeenCalledWith("place-1", 40000, "Ghi chú nháp cũ");

    // Updating a sibling card's place fields (same deckSignature) preserves unsaved drafts
    const updatedDeck = makeDeck().map((c) =>
      c.slot === 2
        ? { ...c, place: { ...c.place, effective_price: 55000 } }
        : c,
    );
    rerender(
      <GachaStage
        {...baseProps}
        cards={updatedDeck}
        revealedSlots={[1]}
        onSavePriceAndNote={onSavePriceAndNote}
        onCommitChoice={onCommitChoice}
      />,
    );
    expect(within(front).getByLabelText("Ghi chú cá nhân")).toHaveValue("Ghi chú nháp cũ");

    // Redraw with a new deck (different place IDs) -> drafts clear back to place defaults
    rerender(
      <GachaStage
        {...baseProps}
        cards={makeDeck().map((c) => ({
          ...c,
          place: { ...c.place, id: `redraw-${c.place.id}` },
        }))}
        revealedSlots={[1]}
        onSavePriceAndNote={onSavePriceAndNote}
        onCommitChoice={onCommitChoice}
      />,
    );

    const refreshedFront = container.querySelectorAll(".gacha-card-slot")[0].querySelector(".card-front") as HTMLElement;
    expect(within(refreshedFront).getByLabelText("Giá tự nhập")).toHaveValue(40000);
    expect(within(refreshedFront).getByLabelText("Ghi chú cá nhân")).toHaveValue("Ít cay");
  });

  it("renders a clean empty-state frame when cards is empty and triggers onRedraw on Thử tráo lại", async () => {
    const user = userEvent.setup();
    const onRedraw = vi.fn();
    const { container } = render(<GachaStage {...baseProps} cards={[]} onRedraw={onRedraw} />);
    expect(container.querySelector(".empty-state")).not.toBeNull();
    expect(container.querySelector(".cards-grid")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Thử tráo lại" }));
    expect(onRedraw).toHaveBeenCalledTimes(1);
  });

  it("embeds ChromeHeartsCardBack (Density 3 #ch-grid-dense-3 + #18191C center flower, zero JOKER text) on every wheel card back", () => {
    const { container } = render(<GachaStage {...baseProps} />);

    expect(container.querySelector("pattern#ch-grid-dense-3")).not.toBeNull();
    expect(container.querySelector("g#ch-motif-full")).not.toBeNull();
    expect(container.querySelector(".wheel-stage")).not.toBeNull();

    baseProps.cards.forEach((card) => {
      const chSvg = screen.getByTestId(`ch-card-back-${card.slot}`);
      expect(chSvg).toHaveAttribute("viewBox", "0 0 160 224");
      expect(chSvg.querySelector('rect[fill="url(#ch-grid-dense-3)"]')).not.toBeNull();
      expect(
        chSvg.querySelector('.ch-center-medallion use[fill="#18191C"]'),
      ).not.toBeNull();
    });

    // All 12 wheel backs use ChromeHeartsCardBack SVG
    expect(container.querySelectorAll("svg.ch-card-back-svg")).toHaveLength(12);
    expect((container.textContent ?? "").toUpperCase()).not.toContain("JOKER");
  });

  it("continuously rotates the wheel right-to-left over animation frames even while a card is revealed and renders a spinning ghost slot", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const rafCallbacks: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    let nowMs = 0;
    const stepFrame = (dtMs: number) => {
      act(() => {
        nowMs += dtMs;
        const cb = rafCallbacks.pop();
        if (cb) cb(nowMs);
      });
    };

    const onFlipCard = vi.fn();
    const { container, rerender } = render(
      <GachaStage {...baseProps} onFlipCard={onFlipCard} />,
    );

    const slot2El = container.querySelectorAll(".gacha-card-slot")[1] as HTMLElement;
    const initialWheelX = slot2El.style.getPropertyValue("--wheel-x");
    expect(initialWheelX).not.toBe("");

    // Single click activates press-down (.is-pressing) and calls onFlipCard(2) after 170ms
    const card2Btn = screen.getByRole("button", { name: "Chọn thẻ số 2" });
    fireEvent.click(card2Btn);
    expect(slot2El).toHaveClass("is-pressing");
    expect(onFlipCard).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(170);
    });
    expect(onFlipCard).toHaveBeenCalledWith(2);
    expect(slot2El).not.toHaveClass("is-pressing");

    // Parent updates revealedSlots={[2]} -> card #2 is revealed & popped center, and ghost slot appears on wheel
    rerender(
      <GachaStage {...baseProps} revealedSlots={[2]} onFlipCard={onFlipCard} />,
    );

    expect(slot2El).toHaveClass("is-revealed", "is-popped-center");
    const wheelSlot2 = screen.getByTestId("wheel-ghost-2");
    expect(wheelSlot2).not.toHaveClass("is-ghost");
    expect(wheelSlot2.querySelector(".wheel-companion-inner")).not.toBeNull();
    const ghostTransformBefore = wheelSlot2.style.transform;

    // Advance animation frames while card #2 is open -> wheel slot continues rotating right-to-left with identical un-dimmed opacity
    stepFrame(16);
    stepFrame(400);

    const ghostTransformAfter = screen.getByTestId("wheel-ghost-2").style.transform;
    expect(ghostTransformAfter).not.toBe(ghostTransformBefore);
    expect(
      screen.getByTestId("wheel-ghost-2").style.getPropertyValue("--wheel-opacity"),
    ).toBe(slot2El.style.getPropertyValue("--wheel-opacity"));
    expect(slot2El.style.getPropertyValue("--wheel-x")).not.toBe(initialWheelX);

    // Clicking another spinning card (#5) on the wheel once presses it then pops it to center stage
    const slot5El = container.querySelectorAll(".gacha-card-slot")[4] as HTMLElement;
    const card5Btn = screen.getByRole("button", { name: "Chọn thẻ số 5" });
    fireEvent.click(card5Btn);
    expect(slot5El).toHaveClass("is-pressing");

    act(() => {
      vi.advanceTimersByTime(170);
    });
    expect(onFlipCard).toHaveBeenCalledWith(5);
    expect(slot5El).not.toHaveClass("is-pressing");

    rerender(
      <GachaStage {...baseProps} revealedSlots={[2, 5]} onFlipCard={onFlipCard} />,
    );
    expect(slot5El).toHaveClass("is-revealed", "is-popped-center");
    expect(slot2El).not.toHaveClass("is-popped-center");
    const wheelSlot5 = screen.getByTestId("wheel-ghost-5");
    expect(wheelSlot5).not.toHaveClass("is-ghost");
    expect(wheelSlot5.style.getPropertyValue("--wheel-opacity")).toBe(
      slot5El.style.getPropertyValue("--wheel-opacity"),
    );
    expect(Number(wheelSlot5.style.getPropertyValue("--wheel-opacity"))).toBeGreaterThan(0.5);
  });

  it("updates 3D parallax tilt CSS variables (--tilt-x, --tilt-y) on mouseMove/pointerMove and resets on mouseLeave", () => {
    const { container } = render(
      <GachaStage {...baseProps} revealedSlots={[1]} />,
    );

    const revealedSlot = container.querySelectorAll(".gacha-card-slot")[0] as HTMLElement;
    vi.spyOn(revealedSlot, "getBoundingClientRect").mockReturnValue({
      left: 100,
      top: 100,
      width: 200,
      height: 300,
      right: 300,
      bottom: 400,
      x: 100,
      y: 100,
      toJSON: () => ({}),
    } as DOMRect);

    fireEvent.mouseMove(revealedSlot, { clientX: 280, clientY: 130 });
    const tiltX = parseFloat(revealedSlot.style.getPropertyValue("--tilt-x"));
    const tiltY = parseFloat(revealedSlot.style.getPropertyValue("--tilt-y"));
    expect(tiltX).toBeGreaterThan(0);
    expect(tiltX).toBeLessThanOrEqual(8);
    expect(tiltY).toBeGreaterThan(0);
    expect(tiltY).toBeLessThanOrEqual(8);

    fireEvent.mouseLeave(revealedSlot);
    expect(parseFloat(revealedSlot.style.getPropertyValue("--tilt-x"))).toBe(0);
    expect(parseFloat(revealedSlot.style.getPropertyValue("--tilt-y"))).toBe(0);

    fireEvent.pointerMove(revealedSlot, { clientX: 120, clientY: 360 });
    expect(parseFloat(revealedSlot.style.getPropertyValue("--tilt-x"))).toBeLessThan(0);
    expect(parseFloat(revealedSlot.style.getPropertyValue("--tilt-y"))).toBeLessThan(0);

    fireEvent.pointerLeave(revealedSlot);
    expect(parseFloat(revealedSlot.style.getPropertyValue("--tilt-x"))).toBe(0);
    expect(parseFloat(revealedSlot.style.getPropertyValue("--tilt-y"))).toBe(0);
  });

  it("renders 6 clickable companion cards to complete the 12-card wheel and supports closing/reopening popped cards via Đóng button, Escape key, and ghost slot click", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <GachaStage {...baseProps} revealedSlots={[2]} />,
    );

    // 6 primary .gacha-card-slot elements + 6 clickable .wheel-arc-slot.is-companion cards = 12 wheel slots
    const interactiveSlots = container.querySelectorAll(".gacha-card-slot");
    const companionSlots = container.querySelectorAll(".wheel-arc-slot.is-companion");
    expect(interactiveSlots).toHaveLength(6);
    expect(companionSlots).toHaveLength(6);

    const slot2El = interactiveSlots[1] as HTMLElement;
    expect(slot2El).toHaveClass("is-revealed", "is-popped-center");

    const ghost2 = screen.getByTestId("wheel-ghost-2");
    expect(ghost2).not.toHaveClass("is-ghost");
    expect(ghost2.style.getPropertyValue("--wheel-opacity")).toBe(
      slot2El.style.getPropertyValue("--wheel-opacity"),
    );

    // Clicking "Đóng" button on the popped card closes the center modal while keeping full-opacity card on wheel
    const closeBtn = within(slot2El).getByRole("button", { name: "Đóng thẻ đang mở" });
    await user.click(closeBtn);
    expect(slot2El).not.toHaveClass("is-popped-center");

    // Clicking the card on the wheel presses down (170ms) and reopens that card in the center
    await user.click(ghost2);
    await vi.waitFor(() => {
      expect(slot2El).toHaveClass("is-popped-center");
    });

    // Pressing Escape dismisses the popped card
    await user.keyboard("{Escape}");
    expect(slot2El).not.toHaveClass("is-popped-center");
  });

  it("reopens an already-revealed slot via companion card without redundantly invoking onFlipCard", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const onFlipCard = vi.fn();
    const { container } = render(
      <GachaStage
        {...baseProps}
        revealedSlots={[1, 2, 3, 4, 5, 6]}
        onFlipCard={onFlipCard}
      />,
    );

    const slots = container.querySelectorAll(".gacha-card-slot");
    // Initially slot 6 (last revealed) is popped center; close it first
    expect(slots[5]).toHaveClass("is-popped-center");
    fireEvent.click(within(slots[5] as HTMLElement).getByRole("button", { name: "Đóng thẻ đang mở" }));
    expect(slots[5]).not.toHaveClass("is-popped-center");

    // Clicking companion 6 maps to slot 1 (already revealed): should press down & reopen slot 1 without calling onFlipCard
    const companion6 = screen.getByTestId("wheel-companion-6");
    fireEvent.click(companion6);
    expect(companion6).toHaveClass("is-pressing");

    act(() => {
      vi.advanceTimersByTime(170);
    });
    expect(companion6).not.toHaveClass("is-pressing");
    expect(slots[0]).toHaveClass("is-revealed", "is-popped-center");
    expect(onFlipCard).not.toHaveBeenCalled();

    // Also verify reduced-motion reopen path skips redundant onFlipCard
    const originalMatchMedia = window.matchMedia;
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

    try {
      const companion7 = screen.getByTestId("wheel-companion-7");
      fireEvent.click(companion7);
      expect(slots[1]).toHaveClass("is-revealed", "is-popped-center");
      expect(onFlipCard).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(window, "matchMedia", {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
    }
  });
});
