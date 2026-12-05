import { useEffect, useState } from "react";
import {
  commitRollChoice,
  crawlGoogleMapsCanTho,
  createManualPlace,
  deletePlace,
  drawSixCards,
  fetchPlaces,
  fetchRollHistory,
  unlockHistoryEarly,
  updatePlace,
  updatePlacePriceAndNote,
} from "./api";
import { CooldownHistoryTab } from "./components/CooldownHistoryTab";
import { GachaStage } from "./components/GachaStage";
import { HeroMorphHeadline } from "./components/HeroMorphHeadline";
import {
  PLACE_TYPE_PRESETS,
  PlacesCrawlerTab,
} from "./components/PlacesCrawlerTab";
import {
  applyScalingTokensToRoot,
  computeScalingTokens,
  type ScalingTokens,
} from "./scrollStory/storyMath";
import type { DrawnCard, MealTime, PlaceItem, RollHistoryItem } from "./types";

type AppTab = "roll" | "places" | "history";

const THEME_STORAGE_KEY = "angihomnay-theme";
const GITHUB_REPO_URL = "https://github.com/rcryan-hniht/angihomnay";

function getInitialTheme(): "light" | "dark" {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function BackArrowIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="inline-icon"
      aria-hidden="true"
    >
      <path d="M13 8H3M7 4L3 8l4 4" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

function ThemeToggleIcon({ theme }: { theme: "light" | "dark" }) {
  if (theme === "light") {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
    );
  }
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
}

export function App() {
  const [theme, setTheme] = useState<"light" | "dark">(getInitialTheme);
  const [activeTab, setActiveTab] = useState<AppTab>("roll");
  const [tokens, setTokens] = useState<ScalingTokens>(() =>
    typeof window !== "undefined"
      ? applyScalingTokensToRoot(window.innerWidth, window.innerHeight)
      : computeScalingTokens(1440, 900),
  );

  const [district, setDistrict] = useState("Tất cả");
  const [placeType, setPlaceType] = useState("Tất cả");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [mealTime, setMealTime] = useState<MealTime | "">("");

  const [cards, setCards] = useState<DrawnCard[]>([]);
  const [revealedSlots, setRevealedSlots] = useState<number[]>([]);
  const [poppedSlot, setPoppedSlot] = useState<number | null>(null);
  const [closePoppedTrigger, setClosePoppedTrigger] = useState(0);
  const [committedPlaceId, setCommittedPlaceId] = useState<string | null>(null);
  const [excludedCount, setExcludedCount] = useState(0);
  const [eligiblePool, setEligiblePool] = useState(0);
  const [algorithmNote, setAlgorithmNote] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [rollError, setRollError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [places, setPlaces] = useState<PlaceItem[]>([]);
  const [history, setHistory] = useState<RollHistoryItem[]>([]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const handleResize = () => {
      setTokens(applyScalingTokensToRoot(window.innerWidth, window.innerHeight));
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  const selectView = (tab: AppTab) => {
    setActiveTab(tab);
    setPoppedSlot(null);
    setClosePoppedTrigger((prev) => prev + 1);
    setRollError(null);
    setHistoryError(null);
  };

  const handleDraw = async () => {
    setIsLoading(true);
    setRollError(null);
    try {
      const parsedMaxPrice = Number(maxPrice);
      const validMaxPrice =
        maxPrice.trim() !== "" &&
        Number.isFinite(parsedMaxPrice) &&
        parsedMaxPrice > 0
          ? Math.max(1, Math.round(parsedMaxPrice))
          : null;
      const res = await drawSixCards({
        district,
        max_price: validMaxPrice,
        meal_time: mealTime || null,
        place_type: placeType,
      });
      setCards(res.cards);
      setRevealedSlots([]);
      setCommittedPlaceId(null);
      setExcludedCount(res.excluded_locked_count);
      setEligiblePool(res.total_eligible_pool);
      setAlgorithmNote(res.algorithm_note);
    } catch (err) {
      setRollError(err instanceof Error ? err.message : "Lỗi rút thẻ");
    } finally {
      setIsLoading(false);
    }
  };

  const loadAuxData = async () => {
    try {
      const [pList, hList] = await Promise.all([
        fetchPlaces(),
        fetchRollHistory(),
      ]);
      setPlaces(pList);
      setHistory(hList);
    } catch {
      // ignore initial offline error
    }
  };

  useEffect(() => {
    void handleDraw();
    void loadAuxData();
  }, []);

  const handleFlipCard = (slot: number) => {
    setRevealedSlots((prev) => (prev.includes(slot) ? prev : [...prev, slot]));
  };

  const handleRevealRemaining = () => {
    setRevealedSlots(cards.map((c) => c.slot));
  };

  const handleSavePriceAndNote = async (
    placeId: string,
    userPrice: number | undefined,
    userNote: string,
    isFavorite: boolean,
  ) => {
    setRollError(null);
    try {
      const updated = await updatePlacePriceAndNote(placeId, {
        user_price: userPrice,
        user_note: userNote,
        is_favorite: isFavorite,
      });
      setCards((prev) =>
        prev.map((c) =>
          c.place.id === placeId
            ? { ...c, place: updated, rarity: updated.rarity, skin_name: updated.skin_name }
            : c,
        ),
      );
      setPlaces((prev) => prev.map((p) => (p.id === placeId ? updated : p)));
    } catch (err) {
      setRollError(
        err instanceof Error ? err.message : "Đã xảy ra lỗi, vui lòng thử lại",
      );
    }
  };

  const handleCommitChoice = async (
    placeId: string,
    spentPrice: number,
    note: string,
  ) => {
    setRollError(null);
    try {
      const item = await commitRollChoice({
        place_id: placeId,
        spent_price: spentPrice,
        note,
      });
      setCommittedPlaceId(placeId);
      setHistory((prev) => [item, ...prev]);
      await loadAuxData();
    } catch (err) {
      setRollError(
        err instanceof Error ? err.message : "Đã xảy ra lỗi, vui lòng thử lại",
      );
    }
  };

  const districtOptions = Array.from(
    new Set([
      "Ninh Kiều",
      "Cái Răng",
      "Bình Thủy",
      "Phong Điền",
      "Ô Môn",
      "Thốt Nốt",
      ...places
        .map((p) => p.district?.trim())
        .filter((d): d is string => Boolean(d)),
    ]),
  );

  const placeTypeOptions = Array.from(
    new Set([
      ...PLACE_TYPE_PRESETS,
      ...places
        .map((p) => p.place_type?.trim())
        .filter((t): t is string => Boolean(t)),
    ]),
  );

  const activeLockedCount = history.filter((h) => h.is_active_lock).length;
  const placesDisplayCount = places.length > 0 ? places.length : eligiblePool;

  return (
    <div
      className={`single-page-shell${activeTab === "roll" ? " is-roll-tab" : ""}`}
      data-testid="single-page-shell"
    >
      <div className="floating-corner-actions">
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="theme-icon-btn floating-action-btn"
          data-testid="github-repo-link"
          aria-label="Mã nguồn GitHub"
          title="Xem mã nguồn trên GitHub"
        >
          <GitHubIcon />
        </a>
        <button
          type="button"
          className="theme-icon-btn floating-theme-btn"
          data-testid="theme-toggle"
          onClick={handleToggleTheme}
          aria-label={
            theme === "light"
              ? "Chuyển sang giao diện tối"
              : "Chuyển sang giao diện sáng"
          }
          title={theme === "light" ? "Chế độ tối" : "Chế độ sáng"}
        >
          <ThemeToggleIcon theme={theme} />
        </button>
      </div>

      <main
        id="gacha-workspace"
        className="app-container"
        data-testid="gacha-workspace"
      >
        {activeTab === "roll" ? (
          <>
            <div
              className={`page-head wheel-center-block${poppedSlot !== null ? " is-dimmed" : ""}`}
              data-testid="wheel-center-block"
            >
              <HeroMorphHeadline tokens={tokens} />
              <div className="hero-status-chips">
                <button
                  type="button"
                  className="status-nav-chip tabular-nums"
                  onClick={() => selectView("places")}
                >
                  {placesDisplayCount} quán Cần Thơ
                </button>
                <button
                  type="button"
                  className="status-nav-chip tabular-nums"
                  onClick={() => selectView("history")}
                >
                  {activeLockedCount} quán đã ăn
                </button>
              </div>
            </div>

            <div className="filter-bar">
              <div className="filter-controls">
                <select
                  className="select"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  aria-label="Lọc theo quận Cần Thơ"
                >
                  <option value="Tất cả">Quận Cần Thơ: Tất cả</option>
                  {districtOptions.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>

                <select
                  className="select"
                  value={placeType}
                  onChange={(e) => setPlaceType(e.target.value)}
                  aria-label="Lọc theo kiểu quán"
                >
                  <option value="Tất cả">Kiểu quán: Tất cả</option>
                  {placeTypeOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>

                <select
                  className="select"
                  value={mealTime}
                  onChange={(e) => setMealTime(e.target.value as MealTime | "")}
                  aria-label="Lọc theo bữa ăn"
                >
                  <option value="">Bữa ăn: Tất cả</option>
                  <option value="sang">Bữa sáng</option>
                  <option value="trua">Bữa trưa</option>
                  <option value="toi">Bữa tối</option>
                  <option value="an_vat">Ăn vặt</option>
                  <option value="dem">Ăn đêm</option>
                </select>

                <input
                  className="input tabular-nums"
                  type="number"
                  min={1}
                  placeholder="Giá trần (VD: 50000)"
                  aria-label="Giá trần"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                />

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void handleDraw()}
                >
                  Lọc &amp; tráo
                </button>
              </div>
            </div>

            {rollError ? (
              <p className="inline-error-msg" role="alert">
                {rollError}
              </p>
            ) : null}

            <GachaStage
              cards={cards}
              revealedSlots={revealedSlots}
              committedPlaceId={committedPlaceId}
              excludedLockedCount={excludedCount}
              totalEligiblePool={eligiblePool}
              algorithmNote={algorithmNote}
              isLoading={isLoading}
              tokens={tokens}
              closePoppedTrigger={closePoppedTrigger}
              onPoppedSlotChange={setPoppedSlot}
              onFlipCard={handleFlipCard}
              onRevealRemaining={handleRevealRemaining}
              onRedraw={() => void handleDraw()}
              onSavePriceAndNote={handleSavePriceAndNote}
              onCommitChoice={handleCommitChoice}
            />
          </>
        ) : null}

        {activeTab === "places" ? (
          <>
            <div className="subpage-top-nav">
              <button
                type="button"
                className="status-nav-chip"
                onClick={() => selectView("roll")}
              >
                <BackArrowIcon />
                <span>Quay lại rút thẻ</span>
              </button>
              <button
                type="button"
                className="status-nav-chip tabular-nums"
                onClick={() => selectView("history")}
              >
                {activeLockedCount} quán đã ăn
              </button>
            </div>

            <div className="page-head">
              <h1>Kho quán Cần Thơ</h1>
              <p className="page-sub tabular-nums">
                {places.length} quán ăn đã lưu
              </p>
            </div>

            <PlacesCrawlerTab
              places={places}
              onCrawl={async (q, dist) => {
                const res = await crawlGoogleMapsCanTho({ query: q, district: dist });
                await loadAuxData();
                await handleDraw();
                return res;
              }}
              onCreatePlace={async (payload) => {
                const created = await createManualPlace(payload);
                setPlaces((prev) => [created, ...prev]);
                await handleDraw();
              }}
              onUpdatePlace={async (placeId, payload) => {
                const updated = await updatePlace(placeId, payload);
                setPlaces((prev) =>
                  prev.map((p) => (p.id === placeId ? updated : p)),
                );
                setCards((prev) =>
                  prev.map((c) =>
                    c.place.id === placeId
                      ? {
                          ...c,
                          place: updated,
                          rarity: updated.rarity,
                          skin_name: updated.skin_name,
                        }
                      : c,
                  ),
                );
                await handleDraw();
              }}
              onDeletePlace={async (placeId) => {
                await deletePlace(placeId);
                setPlaces((prev) => prev.filter((p) => p.id !== placeId));
                setCards((prev) => prev.filter((c) => c.place.id !== placeId));
                await loadAuxData();
                await handleDraw();
              }}
            />
          </>
        ) : null}

        {activeTab === "history" ? (
          <>
            <div className="subpage-top-nav">
              <button
                type="button"
                className="status-nav-chip"
                onClick={() => selectView("roll")}
              >
                <BackArrowIcon />
                <span>Quay lại rút thẻ</span>
              </button>
              <button
                type="button"
                className="status-nav-chip tabular-nums"
                onClick={() => selectView("places")}
              >
                {places.length} quán Cần Thơ
              </button>
            </div>

            <div className="page-head">
              <h1>Đã ăn gần đây</h1>
              <p className="page-sub tabular-nums">
                {activeLockedCount} quán đã ăn trong 3 ngày qua · tạm nghỉ để không lặp món
              </p>
            </div>

            {historyError ? (
              <p className="inline-error-msg" role="alert">
                {historyError}
              </p>
            ) : null}

            <CooldownHistoryTab
              history={history}
              onUnlockEarly={async (id) => {
                setHistoryError(null);
                try {
                  await unlockHistoryEarly(id);
                  await loadAuxData();
                  await handleDraw();
                } catch (err) {
                  setHistoryError(
                    err instanceof Error
                      ? err.message
                      : "Đã xảy ra lỗi, vui lòng thử lại",
                  );
                }
              }}
            />
          </>
        ) : null}
      </main>
    </div>
  );
}
