import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { CAN_THO_STORY_CARDS, computeGridCellStyle } from "../scrollStory/storyData";
import {
  clamp,
  computeContinuousWheelSlotPose,
  computeScalingTokens,
  type ScalingTokens,
} from "../scrollStory/storyMath";
import type { DrawnCard } from "../types";
import {
  ChromeHeartsCardBack,
  ChromeHeartsCardBackDefs,
} from "./ChromeHeartsCardBack";

const PRESS_DURATION_MS = 170;

interface Props {
  cards: DrawnCard[];
  revealedSlots: number[];
  committedPlaceId: string | null;
  excludedLockedCount: number;
  totalEligiblePool: number;
  algorithmNote?: string;
  isLoading: boolean;
  tokens?: ScalingTokens;
  closePoppedTrigger?: number;
  onPoppedSlotChange?: (slot: number | null) => void;
  onFlipCard: (slot: number) => void;
  onRevealRemaining?: () => void;
  onRedraw: () => void;
  onSavePriceAndNote: (
    placeId: string,
    userPrice: number | undefined,
    userNote: string,
    isFavorite: boolean,
  ) => Promise<void>;
  onCommitChoice: (placeId: string, price: number, note: string) => Promise<void>;
}

function getReducedMotionPreferred(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return Boolean(window.matchMedia("(prefers-reduced-motion: reduce)")?.matches);
}

function DeckEmblemIcon() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 12h16a8 8 0 0 1-16 0Z" />
      <path d="M8 20h8" />
      <path d="m14 4 4 6" />
      <path d="m18 3 2 7" />
    </svg>
  );
}

function StarOutlineIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="inline-icon"
      aria-hidden="true"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

function FavoriteHeartIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill={active ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="inline-icon"
      aria-hidden="true"
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}

export function GachaStage({
  cards,
  revealedSlots,
  committedPlaceId,
  isLoading,
  tokens: externalTokens,
  closePoppedTrigger = 0,
  onPoppedSlotChange,
  onFlipCard,
  onRedraw,
  onSavePriceAndNote,
  onCommitChoice,
}: Props) {
  const [pressingTarget, setPressingTarget] = useState<{
    slot: number;
    wheelIdx: number;
  } | null>(null);
  const [activeRevealedSlot, setActiveRevealedSlot] = useState<number | null>(() =>
    revealedSlots.length > 0 ? revealedSlots[revealedSlots.length - 1] : null,
  );
  const [tiltBySlot, setTiltBySlot] = useState<Record<number, { x: number; y: number }>>({});
  const [wheelState, setWheelState] = useState<{ rotSlots: number; dealProgress: number }>(() => ({
    rotSlots: 0,
    dealProgress: getReducedMotionPreferred() ? 1 : 0,
  }));
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const pressTimeoutRef = useRef<number | null>(null);
  const onFlipCardRef = useRef(onFlipCard);
  onFlipCardRef.current = onFlipCard;
  const revealedSlotsRef = useRef<number[]>(revealedSlots);
  revealedSlotsRef.current = revealedSlots;
  const prevRevealedSlotsRef = useRef<number[]>(revealedSlots);
  const deckSignature = cards.map((c) => `${c.slot}:${c.place.id}`).join("|");

  const clearPendingPress = () => {
    if (pressTimeoutRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(pressTimeoutRef.current);
      pressTimeoutRef.current = null;
    }
  };

  const activeTokens = useMemo(
    () =>
      externalTokens ??
      computeScalingTokens(
        typeof window !== "undefined" ? window.innerWidth : 1440,
        typeof window !== "undefined" ? window.innerHeight : 900,
      ),
    [externalTokens],
  );

  useEffect(() => {
    clearPendingPress();
    setPressingTarget(null);
    setActiveRevealedSlot(
      revealedSlots.length > 0 ? revealedSlots[revealedSlots.length - 1] : null,
    );
    prevRevealedSlotsRef.current = revealedSlots;
    setTiltBySlot({});
    setPriceDrafts({});
    setNoteDrafts({});
    setWheelState((prev) => ({
      ...prev,
      dealProgress: getReducedMotionPreferred() ? 1 : 0,
    }));
  }, [deckSignature]);

  useEffect(() => {
    const prev = prevRevealedSlotsRef.current;
    prevRevealedSlotsRef.current = revealedSlots;
    if (revealedSlots.length === 0) {
      setActiveRevealedSlot(null);
      return;
    }
    const newlyAdded = revealedSlots.filter((s) => !prev.includes(s));
    if (newlyAdded.length > 0) {
      setActiveRevealedSlot(newlyAdded[newlyAdded.length - 1]);
    } else if (activeRevealedSlot !== null && !revealedSlots.includes(activeRevealedSlot)) {
      setActiveRevealedSlot(revealedSlots[revealedSlots.length - 1]);
    }
  }, [revealedSlots, activeRevealedSlot]);

  useEffect(() => {
    if (closePoppedTrigger > 0) {
      clearPendingPress();
      setPressingTarget(null);
      setActiveRevealedSlot(null);
    }
  }, [closePoppedTrigger]);

  useEffect(() => {
    return () => {
      clearPendingPress();
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (getReducedMotionPreferred()) {
      setWheelState((prev) => (prev.dealProgress === 1 ? prev : { ...prev, dealProgress: 1 }));
      return;
    }

    let rafId = 0;
    let lastTimeMs: number | null = null;

    const tick = (nowMs: number) => {
      const rawDt = lastTimeMs === null ? 16.67 : nowMs - lastTimeMs;
      const dtMs = Math.min(1000, Math.max(0, rawDt));
      lastTimeMs = nowMs;

      setWheelState((prev) => ({
        rotSlots: prev.rotSlots - (dtMs / 1000) * 0.42,
        dealProgress: Math.min(1, prev.dealProgress + dtMs / 750),
      }));

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [deckSignature]);

  useEffect(() => {
    if (activeRevealedSlot === null) return;
    const handleWindowKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveRevealedSlot(null);
      }
    };
    window.addEventListener("keydown", handleWindowKeyDown);
    return () => window.removeEventListener("keydown", handleWindowKeyDown);
  }, [activeRevealedSlot]);

  const poppedSlot =
    activeRevealedSlot !== null && revealedSlots.includes(activeRevealedSlot)
      ? activeRevealedSlot
      : null;

  useEffect(() => {
    onPoppedSlotChange?.(poppedSlot);
  }, [poppedSlot, onPoppedSlotChange]);

  const handleClosePopped = () => {
    setActiveRevealedSlot(null);
  };

  const triggerPressAndOpen = (
    slot: number,
    wheelIdx: number,
    target?: HTMLElement | null,
  ) => {
    if (pressingTarget !== null || pressTimeoutRef.current !== null) return;
    target?.blur();
    if (getReducedMotionPreferred() || typeof window === "undefined") {
      setPressingTarget(null);
      setActiveRevealedSlot(slot);
      if (!revealedSlotsRef.current.includes(slot)) {
        onFlipCardRef.current(slot);
      }
      return;
    }
    setPressingTarget({ slot, wheelIdx });
    pressTimeoutRef.current = window.setTimeout(() => {
      pressTimeoutRef.current = null;
      setPressingTarget(null);
      setActiveRevealedSlot(slot);
      if (!revealedSlotsRef.current.includes(slot)) {
        onFlipCardRef.current(slot);
      }
    }, PRESS_DURATION_MS);
  };

  const handleCardBackActivate = (
    slot: number,
    wheelIdx: number,
    target?: HTMLElement | null,
  ) => {
    if (revealedSlots.includes(slot)) return;
    triggerPressAndOpen(slot, wheelIdx, target);
  };

  const handleCardBackKeyDown = (
    e: KeyboardEvent<HTMLDivElement>,
    slot: number,
    wheelIdx: number,
  ) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleCardBackActivate(slot, wheelIdx, e.currentTarget);
    }
  };

  const resolveCompanionCard = (wheelIdx: number): DrawnCard => {
    const mapped = cards[wheelIdx % cards.length];
    if (!revealedSlots.includes(mapped.slot)) {
      return mapped;
    }
    return cards.find((c) => !revealedSlots.includes(c.slot)) ?? mapped;
  };

  const handleCompanionActivate = (
    wheelIdx: number,
    target?: HTMLElement | null,
  ) => {
    if (cards.length === 0) return;
    const targetCard = resolveCompanionCard(wheelIdx);
    triggerPressAndOpen(targetCard.slot, wheelIdx, target);
  };

  const handleCompanionKeyDown = (
    e: KeyboardEvent<HTMLDivElement>,
    wheelIdx: number,
  ) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleCompanionActivate(wheelIdx, e.currentTarget);
    }
  };

  const handleCardTiltMove = (
    slot: number,
    isRevealed: boolean,
    e: MouseEvent<HTMLDivElement> | PointerEvent<HTMLDivElement>,
  ) => {
    if (!isRevealed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const width = rect.width > 0 ? rect.width : 240;
    const height = rect.height > 0 ? rect.height : 360;
    const centerX = rect.left + width / 2;
    const centerY = rect.top + height / 2;
    const normX = clamp((e.clientX - centerX) / (width / 2), -1, 1);
    const normY = clamp((e.clientY - centerY) / (height / 2), -1, 1);
    const tiltX = Number((normX * 8).toFixed(2));
    const tiltY = Number((-normY * 8).toFixed(2));
    setTiltBySlot((prev) => ({
      ...prev,
      [slot]: { x: tiltX, y: tiltY },
    }));
  };

  const handleCardTiltReset = (slot: number) => {
    setTiltBySlot((prev) => {
      if (!prev[slot] || (prev[slot].x === 0 && prev[slot].y === 0)) {
        return prev;
      }
      return {
        ...prev,
        [slot]: { x: 0, y: 0 },
      };
    });
  };

  const totalWheelSlots = Math.max(12, cards.length);

  return (
    <section className="stage">
      <ChromeHeartsCardBackDefs />

      {cards.length === 0 ? (
        <div className="empty-state">
          <p style={{ margin: "0 0 12px" }}>
            Chưa có thẻ nào phù hợp bộ lọc hiện tại. Hãy nới lỏng quận hoặc giá trần rồi thử lại.
          </p>
          <button
            type="button"
            className="btn btn-outline"
            disabled={isLoading}
            onClick={onRedraw}
          >
            {isLoading ? "Đang tráo bài..." : "Thử tráo lại"}
          </button>
        </div>
      ) : (
        <div
          className={`cards-grid wheel-stage${poppedSlot !== null ? " has-popped-card" : ""}`}
          data-testid="wheel-stage"
          data-wheel-rot={wheelState.rotSlots.toFixed(3)}
        >
          {cards.map((card, idx) => {
            const isRevealed = revealedSlots.includes(card.slot);
            const isPressing = pressingTarget !== null && pressingTarget.wheelIdx === idx;
            const isPoppedCenter = isRevealed && poppedSlot === card.slot;
            const pose = computeContinuousWheelSlotPose(
              idx,
              totalWheelSlots,
              wheelState.rotSlots,
              wheelState.dealProgress,
              activeTokens,
            );
            const tilt = tiltBySlot[card.slot] ?? { x: 0, y: 0 };
            const { place } = card;
            const priceInput = priceDrafts[place.id] ?? String(place.effective_price);
            const noteInput = noteDrafts[place.id] ?? place.user_note;
            const parsedPrice = Number(priceInput);
            const validPrice =
              priceInput.trim() !== "" && Number.isFinite(parsedPrice) && parsedPrice >= 1
                ? Math.round(parsedPrice)
                : undefined;
            const isCommitted = committedPlaceId === place.id;
            const frontTabIndex = isRevealed ? 0 : -1;

            return (
              <Fragment key={`${card.slot}-${place.id}`}>
                {isRevealed ? (
                  <div
                    className={`wheel-arc-slot is-wheel-card${isPressing ? " is-pressing" : ""}`}
                    data-testid={`wheel-ghost-${card.slot}`}
                    aria-hidden="true"
                    onClick={(e) => triggerPressAndOpen(card.slot, idx, e.currentTarget)}
                    style={
                      {
                        "--rarity-dot": `var(--rarity-${card.rarity})`,
                        "--wheel-x": `${pose.x.toFixed(1)}px`,
                        "--wheel-y": `${pose.y.toFixed(1)}px`,
                        "--wheel-rot": `${pose.rot.toFixed(2)}deg`,
                        "--wheel-opacity": pose.opacity.toFixed(3),
                        transform: `translate3d(${pose.x.toFixed(1)}px, ${pose.y.toFixed(1)}px, 0) rotate(${pose.rot.toFixed(2)}deg)`,
                      } as CSSProperties
                    }
                  >
                    <div className="wheel-companion-inner">
                      <ChromeHeartsCardBack />
                    </div>
                  </div>
                ) : null}

                <div
                  className={`gacha-card-slot ${isRevealed ? "is-revealed" : "is-facedown"}${isPressing ? " is-pressing" : ""}${isPoppedCenter ? " is-popped-center" : ""}`}
                  onMouseMove={(e) => handleCardTiltMove(card.slot, isRevealed, e)}
                  onPointerMove={(e) => handleCardTiltMove(card.slot, isRevealed, e)}
                  onMouseLeave={() => handleCardTiltReset(card.slot)}
                  onPointerLeave={() => handleCardTiltReset(card.slot)}
                  style={
                    {
                      "--rarity-dot": `var(--rarity-${card.rarity})`,
                      "--wheel-x": `${pose.x.toFixed(1)}px`,
                      "--wheel-y": `${pose.y.toFixed(1)}px`,
                      "--wheel-rot": `${pose.rot.toFixed(2)}deg`,
                      "--wheel-opacity": pose.opacity.toFixed(3),
                      "--tilt-x": `${tilt.x.toFixed(2)}deg`,
                      "--tilt-y": `${tilt.y.toFixed(2)}deg`,
                    } as CSSProperties
                  }
                >
                  <div className="gacha-card-inner">
                    {/* FACE-DOWN CARD BACK */}
                    <div
                      className="card-face card-back"
                      role="button"
                      tabIndex={isRevealed ? -1 : 0}
                      aria-hidden={isRevealed}
                      aria-label={`Chọn thẻ số ${card.slot}`}
                      onClick={(e) => handleCardBackActivate(card.slot, idx, e.currentTarget)}
                      onKeyDown={(e) => handleCardBackKeyDown(e, card.slot, idx)}
                    >
                      <ChromeHeartsCardBack slot={card.slot} />
                      <div className="peel-corner-flap" />

                      <div className="card-back-top">
                        <span
                          className="corner-hint-dot"
                          style={{
                            backgroundColor: "var(--rarity-dot)",
                            opacity: 0.42,
                          }}
                        />
                        <div className="card-back-slot">Thẻ {card.slot}</div>
                      </div>

                      <div className="card-back-center">
                        <div className="card-back-emblem">
                          <DeckEmblemIcon />
                        </div>
                        <div className="card-back-title">Ăn gì hôm nay?</div>
                        <div className="card-back-sub">Chạm một lần để nhấn và lật mở thẻ</div>
                      </div>

                      <div className="card-back-foot">
                        <div className="card-back-hint">Chạm để mở thẻ</div>
                      </div>
                    </div>

                    {/* REVEALED CARD FRONT */}
                    <div className="card-face card-front" aria-hidden={!isRevealed}>
                      <div className="paper-peel-sheet" />
                      <div className="diagonal-slash" />
                      <div
                        className="card-art-banner"
                        data-testid={`card-art-banner-${card.slot}`}
                        style={computeGridCellStyle(
                          CAN_THO_STORY_CARDS[
                            Math.max(0, card.slot - 1) % CAN_THO_STORY_CARDS.length
                          ].cell,
                        )}
                        aria-hidden="true"
                      />

                      <div>
                        <div className="skin-header">
                          <span className={`rarity-pill rarity-${card.rarity}`}>
                            {card.rarity}
                          </span>
                          <div className="skin-header-actions">
                            {card.discount_badge ? (
                              <span className="discount-ribbon">{card.discount_badge}</span>
                            ) : null}
                            <button
                              type="button"
                              className="btn btn-outline btn-sm popped-close-btn"
                              aria-label="Đóng thẻ đang mở"
                              tabIndex={frontTabIndex}
                              onClick={() => handleClosePopped()}
                            >
                              Đóng
                            </button>
                          </div>
                        </div>
                        <div style={{ fontSize: "11.5px", color: "var(--muted)", marginTop: "4px" }}>
                          {card.skin_name}
                        </div>
                        <h3
                          className="place-title"
                          style={{
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                          }}
                        >
                          {place.name}
                        </h3>
                        <div className="dish-sub">
                          <span>
                            {place.dish_name} · {place.place_type ? `${place.place_type} · ` : ""}
                            {place.district} ·{" "}
                          </span>
                          <span
                            className="tabular-nums"
                            style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}
                          >
                            <StarOutlineIcon />
                            {place.rating.toFixed(1)}
                          </span>
                        </div>
                      </div>

                      <div className="price-row">
                        <div>
                          <div style={{ fontSize: "11px", color: "var(--muted)" }}>
                            Giá thực tế / 1 phần
                          </div>
                          <div className="price-main tabular-nums">
                            {place.effective_price.toLocaleString("vi-VN")} đ
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          tabIndex={frontTabIndex}
                          onClick={() =>
                            void onSavePriceAndNote(
                              place.id,
                              validPrice ?? place.effective_price,
                              noteInput,
                              !place.is_favorite,
                            )
                          }
                        >
                          <FavoriteHeartIcon active={place.is_favorite} />
                          <span>{place.is_favorite ? "Quán ruột" : "Lưu ruột"}</span>
                        </button>
                      </div>

                      <div className="inline-edit-box">
                        <div className="inline-row">
                          <input
                            className="inline-input tabular-nums"
                            type="number"
                            min={1}
                            tabIndex={frontTabIndex}
                            value={priceInput}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({
                                ...prev,
                                [place.id]: e.target.value,
                              }))
                            }
                            placeholder="Giá tự nhập (VND)"
                            aria-label="Giá tự nhập"
                          />
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            tabIndex={frontTabIndex}
                            disabled={savingId === place.id}
                            onClick={async () => {
                              setSavingId(place.id);
                              try {
                                await onSavePriceAndNote(
                                  place.id,
                                  validPrice,
                                  noteInput,
                                  place.is_favorite,
                                );
                              } finally {
                                setSavingId(null);
                              }
                            }}
                          >
                            {savingId === place.id ? "Đang lưu..." : "Lưu"}
                          </button>
                        </div>
                        <input
                          className="inline-input"
                          tabIndex={frontTabIndex}
                          value={noteInput}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({
                              ...prev,
                              [place.id]: e.target.value,
                            }))
                          }
                          placeholder="Ghi chú cá nhân (VD: ít cay, thêm chả)..."
                          aria-label="Ghi chú cá nhân"
                        />
                      </div>

                      <div className="card-actions">
                        <button
                          type="button"
                          className={`btn ${isCommitted ? "btn-success" : "btn-primary"}`}
                          style={{ flex: 1 }}
                          tabIndex={frontTabIndex}
                          onClick={() =>
                            void onCommitChoice(
                              place.id,
                              validPrice ?? place.effective_price,
                              noteInput,
                            )
                          }
                        >
                          {isCommitted ? "Đã chốt · Khóa 3 ngày" : "Chốt ăn món này"}
                        </button>
                        {place.google_maps_url ? (
                          <a
                            href={place.google_maps_url}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-outline"
                            style={{ textDecoration: "none" }}
                            tabIndex={frontTabIndex}
                          >
                            Maps
                          </a>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              </Fragment>
            );
          })}
          {cards.length > 0 && cards.length < 12
            ? Array.from({ length: 12 - cards.length }, (_, offset) => {
                const idx = cards.length + offset;
                const isCompanionPressing =
                  pressingTarget !== null && pressingTarget.wheelIdx === idx;
                const companionCard = resolveCompanionCard(idx);
                const pose = computeContinuousWheelSlotPose(
                  idx,
                  totalWheelSlots,
                  wheelState.rotSlots,
                  wheelState.dealProgress,
                  activeTokens,
                );
                return (
                  <div
                    key={`companion-${idx}`}
                    className={`wheel-arc-slot is-companion${isCompanionPressing ? " is-pressing" : ""}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`Chọn thẻ vòng xoay ${idx + 1}`}
                    data-testid={`wheel-companion-${idx}`}
                    onClick={(e) => handleCompanionActivate(idx, e.currentTarget)}
                    onKeyDown={(e) => handleCompanionKeyDown(e, idx)}
                    style={
                      {
                        "--rarity-dot": `var(--rarity-${companionCard.rarity})`,
                        "--wheel-x": `${pose.x.toFixed(1)}px`,
                        "--wheel-y": `${pose.y.toFixed(1)}px`,
                        "--wheel-rot": `${pose.rot.toFixed(2)}deg`,
                        "--wheel-opacity": pose.opacity.toFixed(3),
                      } as CSSProperties
                    }
                  >
                    <div className="wheel-companion-inner">
                      <ChromeHeartsCardBack />
                    </div>
                  </div>
                );
              })
            : null}
        </div>
      )}
    </section>
  );
}
