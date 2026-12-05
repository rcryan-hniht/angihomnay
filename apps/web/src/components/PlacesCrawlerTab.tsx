import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { clamp } from "../scrollStory/storyMath";
import type {
  CrawlGoogleMapsResponse,
  MealTime,
  PlaceItem,
  PlaceUpdatePayload,
} from "../types";

const PRESS_DURATION_MS = 170;

interface Props {
  places: PlaceItem[];
  onCrawl: (query: string, district: string) => Promise<CrawlGoogleMapsResponse | void>;
  onCreatePlace: (payload: {
    name: string;
    dish_name: string;
    dish_category: string;
    place_type: string;
    district: string;
    address: string;
    reference_price: number;
    discount_percent: number;
    user_note: string;
  }) => Promise<void>;
  onUpdatePlace?: (placeId: string, payload: PlaceUpdatePayload) => Promise<void>;
  onDeletePlace?: (placeId: string) => Promise<void>;
}

export const PLACE_TYPE_PRESETS = [
  "Quán ăn",
  "Quán nhậu",
  "Ven đường",
  "Nhà hàng",
  "Quán nước",
] as const;

const DISH_CATEGORY_PRESETS = [
  "Bún/Phở",
  "Cơm",
  "Lẩu/Nướng",
  "Bánh/Ăn vặt",
  "Đặc sản cuốn",
  "Món nước",
] as const;

const MEAL_TIME_OPTIONS: { value: MealTime; label: string }[] = [
  { value: "sang", label: "Bữa sáng" },
  { value: "trua", label: "Bữa trưa" },
  { value: "toi", label: "Bữa tối" },
  { value: "an_vat", label: "Ăn vặt" },
  { value: "dem", label: "Ăn đêm" },
];

const CUSTOM_PLACE_TYPE_VALUE = "__custom__";

const CAN_THO_DISTRICTS = [
  "Ninh Kiều",
  "Cái Răng",
  "Bình Thủy",
  "Phong Điền",
  "Ô Môn",
  "Thốt Nốt",
];

type PoppedCardMode = "actions" | "edit" | "confirm-delete";

function getReducedMotionPreferred(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return Boolean(window.matchMedia("(prefers-reduced-motion: reduce)")?.matches);
}

function StarOutlineIcon() {
  return (
    <svg
      width="13"
      height="13"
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

export function PlacesCrawlerTab({
  places,
  onCrawl,
  onCreatePlace,
  onUpdatePlace,
  onDeletePlace,
}: Props) {
  const [query, setQuery] = useState("vịt nấu chao bánh cống Ninh Kiều Cần Thơ");
  const [crawlDistrict, setCrawlDistrict] = useState("Ninh Kiều");
  const [isCrawling, setIsCrawling] = useState(false);
  const [crawlError, setCrawlError] = useState<string | null>(null);
  const [lastCrawlInfo, setLastCrawlInfo] = useState<{
    query: string;
    places: PlaceItem[];
  } | null>(null);
  const [khoFilter, setKhoFilter] = useState("");

  const [name, setName] = useState("");
  const [dishName, setDishName] = useState("");
  const [category, setCategory] = useState("Bún/Phở");
  const [placeTypeChoice, setPlaceTypeChoice] = useState<string>("Quán ăn");
  const [customPlaceType, setCustomPlaceType] = useState("");
  const [district, setDistrict] = useState("Ninh Kiều");
  const [address, setAddress] = useState("");
  const [price, setPrice] = useState("35000");
  const [discount, setDiscount] = useState("10");
  const [note, setNote] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [pressingPlaceId, setPressingPlaceId] = useState<string | null>(null);
  const [activePlaceId, setActivePlaceId] = useState<string | null>(null);
  const [modalMode, setModalMode] = useState<PoppedCardMode>("actions");
  const [tilt, setTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [editName, setEditName] = useState("");
  const [editDishName, setEditDishName] = useState("");
  const [editCategory, setEditCategory] = useState("Bún/Phở");
  const [editPlaceTypeChoice, setEditPlaceTypeChoice] = useState<string>("Quán ăn");
  const [editCustomPlaceType, setEditCustomPlaceType] = useState("");
  const [editDistrict, setEditDistrict] = useState("Ninh Kiều");
  const [editAddress, setEditAddress] = useState("");
  const [editRefPrice, setEditRefPrice] = useState("35000");
  const [editUserPrice, setEditUserPrice] = useState("");
  const [editDiscount, setEditDiscount] = useState("0");
  const [editRating, setEditRating] = useState("4.5");
  const [editMealTimes, setEditMealTimes] = useState<MealTime[]>(["trua", "toi"]);
  const [editIsFavorite, setEditIsFavorite] = useState(false);
  const [editMapsUrl, setEditMapsUrl] = useState("");
  const [editNote, setEditNote] = useState("");

  const pressTimeoutRef = useRef<number | null>(null);

  const clearPendingPress = () => {
    if (pressTimeoutRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(pressTimeoutRef.current);
      pressTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearPendingPress();
    };
  }, []);

  const activePlace = activePlaceId
    ? places.find((p) => p.id === activePlaceId) ?? null
    : null;

  useEffect(() => {
    if (activePlaceId && !activePlace) {
      setActivePlaceId(null);
      setModalMode("actions");
      setActionError(null);
    }
  }, [activePlaceId, activePlace]);

  useEffect(() => {
    if (!activePlace) return;
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setActivePlaceId(null);
        setModalMode("actions");
        setActionError(null);
        setTilt({ x: 0, y: 0 });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activePlace]);

  const populateEditDrafts = (place: PlaceItem) => {
    setEditName(place.name);
    setEditDishName(place.dish_name);
    setEditCategory(place.dish_category || "Bún/Phở");
    const resolvedType = place.place_type?.trim() || "Quán ăn";
    if ((PLACE_TYPE_PRESETS as readonly string[]).includes(resolvedType)) {
      setEditPlaceTypeChoice(resolvedType);
      setEditCustomPlaceType("");
    } else {
      setEditPlaceTypeChoice(CUSTOM_PLACE_TYPE_VALUE);
      setEditCustomPlaceType(resolvedType);
    }
    setEditDistrict(place.district || "Ninh Kiều");
    setEditAddress(place.address || "");
    setEditRefPrice(String(place.reference_price));
    setEditUserPrice(place.user_price != null ? String(place.user_price) : "");
    setEditDiscount(String(place.discount_percent));
    setEditRating(String(place.rating));
    setEditMealTimes(
      place.meal_times && place.meal_times.length > 0
        ? [...place.meal_times]
        : ["trua", "toi"],
    );
    setEditIsFavorite(Boolean(place.is_favorite));
    setEditMapsUrl(place.google_maps_url || "");
    setEditNote(place.user_note || "");
  };

  const closePoppedCard = () => {
    clearPendingPress();
    setPressingPlaceId(null);
    setActivePlaceId(null);
    setModalMode("actions");
    setActionError(null);
    setTilt({ x: 0, y: 0 });
  };

  const handlePlaceCardActivate = (place: PlaceItem, target?: HTMLElement | null) => {
    if (pressingPlaceId !== null || pressTimeoutRef.current !== null) return;
    target?.blur();
    populateEditDrafts(place);
    setModalMode("actions");
    setActionError(null);
    setTilt({ x: 0, y: 0 });

    if (getReducedMotionPreferred() || typeof window === "undefined") {
      setPressingPlaceId(null);
      setActivePlaceId(place.id);
      return;
    }

    setPressingPlaceId(place.id);
    pressTimeoutRef.current = window.setTimeout(() => {
      pressTimeoutRef.current = null;
      setPressingPlaceId(null);
      setActivePlaceId(place.id);
    }, PRESS_DURATION_MS);
  };

  const handlePlaceCardKeyDown = (e: KeyboardEvent<HTMLElement>, place: PlaceItem) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handlePlaceCardActivate(place, e.currentTarget);
    }
  };

  const handlePoppedTiltMove = (
    e: MouseEvent<HTMLDivElement> | PointerEvent<HTMLDivElement>,
  ) => {
    if (modalMode !== "actions") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const width = rect.width > 0 ? rect.width : 360;
    const height = rect.height > 0 ? rect.height : 460;
    const normX = clamp((e.clientX - (rect.left + width / 2)) / (width / 2), -1, 1);
    const normY = clamp((e.clientY - (rect.top + height / 2)) / (height / 2), -1, 1);
    setTilt({
      x: Number((normX * 6).toFixed(2)),
      y: Number((-normY * 6).toFixed(2)),
    });
  };

  const handlePoppedTiltReset = () => {
    if (tilt.x !== 0 || tilt.y !== 0) {
      setTilt({ x: 0, y: 0 });
    }
  };

  const handleCrawl = async (e: FormEvent) => {
    e.preventDefault();
    if (isCrawling || !query.trim()) return;
    setIsCrawling(true);
    setCrawlError(null);
    try {
      const res = await onCrawl(query.trim(), crawlDistrict);
      if (res && "places" in res) {
        setLastCrawlInfo({
          query: res.query,
          places: res.places,
        });
      }
    } catch (err) {
      setCrawlError(
        err instanceof Error ? err.message : "Đã xảy ra lỗi, vui lòng thử lại",
      );
    } finally {
      setIsCrawling(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (isCreating || !name.trim() || !dishName.trim()) return;
    const parsedPrice = Number(price);
    const referencePrice =
      price.trim() !== "" && Number.isFinite(parsedPrice) && parsedPrice >= 1
        ? Math.round(parsedPrice)
        : 35000;
    const parsedDiscount = Number(discount);
    const discountPercent =
      discount.trim() !== "" && Number.isFinite(parsedDiscount)
        ? Math.min(90, Math.max(0, Math.round(parsedDiscount)))
        : 0;
    const resolvedPlaceType =
      placeTypeChoice === CUSTOM_PLACE_TYPE_VALUE
        ? customPlaceType.trim() || "Quán ăn"
        : placeTypeChoice;
    setIsCreating(true);
    setCreateError(null);
    try {
      await onCreatePlace({
        name: name.trim(),
        dish_name: dishName.trim(),
        dish_category: category,
        place_type: resolvedPlaceType,
        district,
        address: address.trim() || `${district}, Cần Thơ`,
        reference_price: referencePrice,
        discount_percent: discountPercent,
        user_note: note.trim(),
      });
      setName("");
      setDishName("");
      setPlaceTypeChoice("Quán ăn");
      setCustomPlaceType("");
      setAddress("");
      setNote("");
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Đã xảy ra lỗi, vui lòng thử lại",
      );
    } finally {
      setIsCreating(false);
    }
  };

  const toggleEditMealTime = (mt: MealTime) => {
    setEditMealTimes((prev) =>
      prev.includes(mt) ? prev.filter((item) => item !== mt) : [...prev, mt],
    );
  };

  const handleUpdateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activePlace || isSavingEdit || !editName.trim() || !editDishName.trim()) {
      return;
    }

    const parsedRefPrice = Number(editRefPrice);
    const referencePrice =
      editRefPrice.trim() !== "" &&
      Number.isFinite(parsedRefPrice) &&
      parsedRefPrice >= 1
        ? Math.round(parsedRefPrice)
        : activePlace.reference_price;

    const parsedUserPrice = Number(editUserPrice);
    const userPrice =
      editUserPrice.trim() === ""
        ? null
        : Number.isFinite(parsedUserPrice) && parsedUserPrice >= 1
          ? Math.round(parsedUserPrice)
          : null;

    const parsedDiscount = Number(editDiscount);
    const discountPercent =
      editDiscount.trim() !== "" && Number.isFinite(parsedDiscount)
        ? Math.min(90, Math.max(0, Math.round(parsedDiscount)))
        : 0;

    const parsedRating = Number(editRating);
    const rating =
      editRating.trim() !== "" && Number.isFinite(parsedRating)
        ? Math.min(5, Math.max(1, Number(parsedRating.toFixed(1))))
        : activePlace.rating;

    const resolvedPlaceType =
      editPlaceTypeChoice === CUSTOM_PLACE_TYPE_VALUE
        ? editCustomPlaceType.trim() || "Quán ăn"
        : editPlaceTypeChoice;

    setIsSavingEdit(true);
    setActionError(null);
    try {
      await onUpdatePlace?.(activePlace.id, {
        name: editName.trim(),
        dish_name: editDishName.trim(),
        dish_category: editCategory,
        place_type: resolvedPlaceType,
        district: editDistrict,
        address: editAddress.trim() || `${editDistrict}, Cần Thơ`,
        reference_price: referencePrice,
        user_price: userPrice,
        discount_percent: discountPercent,
        rating,
        meal_times: editMealTimes.length > 0 ? editMealTimes : ["trua", "toi"],
        is_favorite: editIsFavorite,
        google_maps_url: editMapsUrl.trim(),
        user_note: editNote.trim(),
      });
      closePoppedCard();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Không thể cập nhật món ăn lúc này",
      );
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!activePlace || isDeleting) return;
    setIsDeleting(true);
    setActionError(null);
    try {
      await onDeletePlace?.(activePlace.id);
      closePoppedCard();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Không thể xóa món ăn lúc này",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const editCategoryOptions = Array.from(
    new Set([
      ...DISH_CATEGORY_PRESETS,
      ...(editCategory ? [editCategory] : []),
    ]),
  );

  const editDistrictOptions = Array.from(
    new Set([
      ...CAN_THO_DISTRICTS,
      ...(editDistrict ? [editDistrict] : []),
    ]),
  );

  const poppedStyle: CSSProperties | undefined =
    tilt.x !== 0 || tilt.y !== 0
      ? ({
          "--tilt-x": `${tilt.x.toFixed(2)}deg`,
          "--tilt-y": `${tilt.y.toFixed(2)}deg`,
        } as CSSProperties)
      : undefined;

  const placesById = new Map(places.map((p) => [p.id, p]));
  const crawlResultPlaces = lastCrawlInfo
    ? lastCrawlInfo.places
        .map((item) => placesById.get(item.id) ?? item)
        .filter((item) => places.length === 0 || placesById.has(item.id))
    : [];

  const normalizedKhoFilter = khoFilter.trim().toLowerCase();
  const filteredPlaces = normalizedKhoFilter
    ? places.filter((p) =>
        `${p.name} ${p.dish_name} ${p.dish_category} ${p.place_type ?? ""} ${p.district} ${p.address} ${p.user_note}`
          .toLowerCase()
          .includes(normalizedKhoFilter),
      )
    : places;

  const renderPlaceCard = (p: PlaceItem, keyPrefix = "saved") => {
    const isPressing = pressingPlaceId === p.id;
    return (
      <article
        key={`${keyPrefix}-${p.id}`}
        className={`place-card is-interactive${isPressing ? " is-pressing" : ""}`}
        data-rarity={p.rarity}
        role="button"
        tabIndex={0}
        aria-label={`Mở thẻ quán ${p.name}`}
        onClick={(e) => handlePlaceCardActivate(p, e.currentTarget)}
        onKeyDown={(e) => handlePlaceCardKeyDown(e, p)}
      >
        <div className="place-card-head">
          <strong>{p.name}</strong>
          <strong className="tabular-nums">
            {p.effective_price.toLocaleString("vi-VN")} đ
          </strong>
        </div>
        <div className="place-card-meta">
          <span>
            {p.dish_name} · {p.dish_category} · {p.district}
          </span>
          <span className="pill pill-neutral tabular-nums">
            <StarOutlineIcon />
            {p.rating.toFixed(1)}
          </span>
        </div>
        <div className="place-card-meta">{p.address}</div>
        {p.user_note ? (
          <div className="place-card-note">Ghi chú: {p.user_note}</div>
        ) : null}
        <div className="place-card-meta">
          <span className={`rarity-pill rarity-${p.rarity}`}>{p.rarity}</span>
          <span className="pill pill-neutral">{p.place_type || "Quán ăn"}</span>
          <span className={`pill ${p.is_locked_3d ? "pill-warn" : "pill-pos"}`}>
            {p.is_locked_3d ? "Đã ăn · Nghỉ 3 ngày" : "Sẵn sàng"}
          </span>
        </div>
      </article>
    );
  };

  return (
    <div className="stack-lg">
      <section className="panel">
        <div className="panel-head">
          <h2>Tìm quán trên Google Map (Cần Thơ)</h2>
        </div>
        <form className="crawler-form" onSubmit={handleCrawl}>
          <div className="field">
            <label htmlFor="crawler-query">Từ khóa Google Map</label>
            <input
              id="crawler-query"
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="VD: bún tôm khô Cái Răng Cần Thơ"
            />
          </div>
          <div className="field">
            <label htmlFor="crawler-district">Quận / Huyện ưu tiên</label>
            <select
              id="crawler-district"
              className="select"
              value={crawlDistrict}
              onChange={(e) => setCrawlDistrict(e.target.value)}
            >
              {CAN_THO_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn btn-primary" disabled={isCrawling}>
            {isCrawling ? "Đang tìm trên Google Map..." : "Tìm trên Google Map"}
          </button>
        </form>
        {crawlError ? (
          <p className="inline-error-msg" role="alert">
            {crawlError}
          </p>
        ) : null}
        {lastCrawlInfo ? (
          <div className="crawl-results-block">
            <div className="panel-head">
              <span className="place-card-meta">
                {crawlResultPlaces.length > 0
                  ? `Kết quả Google Map cho "${lastCrawlInfo.query}" (${crawlResultPlaces.length} quán · đã lưu vào kho)`
                  : `Không tìm thấy quán nào trên Google Map cho "${lastCrawlInfo.query}"`}
              </span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setLastCrawlInfo(null)}
              >
                Ẩn kết quả
              </button>
            </div>
            {crawlResultPlaces.length > 0 ? (
              <div className="places-grid" data-testid="crawl-results-grid">
                {crawlResultPlaces.map((p) => renderPlaceCard(p, "crawl"))}
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Tự thêm quán ăn, giá &amp; ghi chú cá nhân</h2>
        </div>
        <form className="manual-form-grid" onSubmit={handleCreate}>
          <div className="field">
            <label htmlFor="place-name">Tên quán</label>
            <input
              id="place-name"
              className="input"
              placeholder="VD: Bún Bò Huỳnh Châu"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="place-dish-name">Tên món đặc trưng</label>
            <input
              id="place-dish-name"
              className="input"
              placeholder="VD: Bún bò Huế"
              value={dishName}
              onChange={(e) => setDishName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="place-category">Danh mục món</label>
            <select
              id="place-category"
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {DISH_CATEGORY_PRESETS.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="place-type">Kiểu quán</label>
            <select
              id="place-type"
              className="select"
              value={placeTypeChoice}
              onChange={(e) => setPlaceTypeChoice(e.target.value)}
            >
              {PLACE_TYPE_PRESETS.map((pt) => (
                <option key={pt} value={pt}>
                  {pt}
                </option>
              ))}
              <option value={CUSTOM_PLACE_TYPE_VALUE}>Khác (tự nhập)</option>
            </select>
          </div>
          {placeTypeChoice === CUSTOM_PLACE_TYPE_VALUE ? (
            <div className="field">
              <label htmlFor="place-type-custom">Tự nhập kiểu quán</label>
              <input
                id="place-type-custom"
                className="input"
                placeholder="VD: Xe đẩy, Buffet, Quán vỉa hè"
                value={customPlaceType}
                onChange={(e) => setCustomPlaceType(e.target.value)}
              />
            </div>
          ) : null}
          <div className="field">
            <label htmlFor="place-district">Quận / Huyện</label>
            <select
              id="place-district"
              className="select"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
            >
              {CAN_THO_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="place-price">Giá tham khảo (VND)</label>
            <input
              id="place-price"
              className="input tabular-nums"
              type="number"
              min={1}
              placeholder="35000"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="place-discount">Giảm giá (%)</label>
            <input
              id="place-discount"
              className="input tabular-nums"
              type="number"
              min={0}
              max={90}
              placeholder="10"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="place-address">Địa chỉ</label>
            <input
              id="place-address"
              className="input"
              placeholder="Số nhà, đường, phường"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="place-note">Ghi chú cá nhân</label>
            <input
              id="place-note"
              className="input"
              placeholder="VD: Quán đông buổi trưa"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={isCreating}>
            {isCreating ? "Đang lưu..." : "Lưu quán"}
          </button>
        </form>
        {createError ? (
          <p className="inline-error-msg" role="alert">
            {createError}
          </p>
        ) : null}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Kho quán ăn Cần Thơ</h2>
          <div className="kho-head-tools">
            <input
              className="input kho-filter-input"
              aria-label="Tìm nhanh trong kho quán"
              placeholder="Tìm nhanh tên quán, món ăn..."
              value={khoFilter}
              onChange={(e) => setKhoFilter(e.target.value)}
            />
            <span className="pill pill-neutral tabular-nums">
              {filteredPlaces.length} quán
            </span>
          </div>
        </div>
        {places.length === 0 ? (
          <div className="empty-state">
            Chưa có quán nào trong kho. Hãy tìm trên Google Map hoặc tự thêm quán mới ở trên.
          </div>
        ) : filteredPlaces.length === 0 ? (
          <div className="empty-state">
            Không có quán nào trong kho khớp với từ khóa lọc hiện tại.
          </div>
        ) : (
          <div className="places-grid" data-testid="saved-places-grid">
            {filteredPlaces.map((p) => renderPlaceCard(p, "saved"))}
          </div>
        )}
      </section>

      {activePlace ? (
        <>
          <div
            className="place-popped-backdrop"
            data-testid="place-popped-backdrop"
            onClick={closePoppedCard}
          />
          <div
            className={`place-popped-slot gacha-card-slot is-revealed is-popped-center${modalMode === "edit" ? " is-editing" : ""}`}
            data-testid="place-popped-slot"
            data-rarity={activePlace.rarity}
            onMouseMove={handlePoppedTiltMove}
            onPointerMove={handlePoppedTiltMove}
            onMouseLeave={handlePoppedTiltReset}
            onPointerLeave={handlePoppedTiltReset}
            style={poppedStyle}
          >
            <div className="gacha-card-inner">
              <div className="card-face card-front place-popped-front">
                <div className="paper-peel-sheet" />
                <div className="diagonal-slash" />

                <div className="skin-header">
                  <div className="place-card-meta">
                    <span className={`rarity-pill rarity-${activePlace.rarity}`}>
                      {activePlace.rarity}
                    </span>
                    <span className="pill pill-neutral">
                      {activePlace.place_type || "Quán ăn"}
                    </span>
                    {activePlace.is_favorite ? (
                      <span className="pill pill-pos">Quán ruột</span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm popped-close-btn"
                    onClick={closePoppedCard}
                  >
                    Đóng
                  </button>
                </div>

                {modalMode === "actions" ? (
                  <div className="place-popped-body">
                    <div>
                      <h3 className="place-title">{activePlace.name}</h3>
                      <div className="place-card-meta">
                        <span>
                          {activePlace.dish_name} · {activePlace.dish_category} ·{" "}
                          {activePlace.district}
                        </span>
                        <span className="pill pill-neutral tabular-nums">
                          <StarOutlineIcon />
                          {activePlace.rating.toFixed(1)}
                        </span>
                      </div>
                    </div>

                    <div className="price-row">
                      <div>
                        <div className="place-price-caption">Giá hiển thị</div>
                        <div className="price-main tabular-nums">
                          {activePlace.effective_price.toLocaleString("vi-VN")} đ
                        </div>
                      </div>
                      <span
                        className={`pill ${activePlace.is_locked_3d ? "pill-warn" : "pill-pos"}`}
                      >
                        {activePlace.is_locked_3d ? "Đã ăn · Nghỉ 3 ngày" : "Sẵn sàng"}
                      </span>
                    </div>

                    <div className="place-card-meta">{activePlace.address}</div>
                    {activePlace.user_note ? (
                      <div className="place-card-note">
                        Ghi chú: {activePlace.user_note}
                      </div>
                    ) : null}

                    <div className="card-actions place-popped-actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          populateEditDrafts(activePlace);
                          setActionError(null);
                          setTilt({ x: 0, y: 0 });
                          setModalMode("edit");
                        }}
                      >
                        Cập nhật món
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-danger-outline"
                        onClick={() => {
                          setActionError(null);
                          setTilt({ x: 0, y: 0 });
                          setModalMode("confirm-delete");
                        }}
                      >
                        Xóa món
                      </button>
                      {activePlace.google_maps_url ? (
                        <a
                          href={activePlace.google_maps_url}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline place-maps-link"
                        >
                          Maps
                        </a>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {modalMode === "confirm-delete" ? (
                  <div className="place-popped-body">
                    <h3 className="place-title">{activePlace.name}</h3>
                    <p className="place-card-note">
                      Bạn chắc chắn muốn xóa &ldquo;{activePlace.name}&rdquo; khỏi kho quán Cần Thơ?
                    </p>
                    {actionError ? (
                      <p className="inline-error-msg" role="alert">
                        {actionError}
                      </p>
                    ) : null}
                    <div className="card-actions place-popped-actions">
                      <button
                        type="button"
                        className="btn btn-danger"
                        disabled={isDeleting}
                        onClick={() => void handleConfirmDelete()}
                      >
                        {isDeleting ? "Đang xóa..." : "Xác nhận xóa"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline"
                        disabled={isDeleting}
                        onClick={() => {
                          setActionError(null);
                          setModalMode("actions");
                        }}
                      >
                        Hủy
                      </button>
                    </div>
                  </div>
                ) : null}

                {modalMode === "edit" ? (
                  <form className="place-edit-form" onSubmit={handleUpdateSubmit}>
                    <div className="place-edit-grid">
                      <div className="field">
                        <label htmlFor="edit-place-name">Tên quán</label>
                        <input
                          id="edit-place-name"
                          className="input"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="edit-dish-name">Tên món đặc trưng</label>
                        <input
                          id="edit-dish-name"
                          className="input"
                          value={editDishName}
                          onChange={(e) => setEditDishName(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="edit-dish-category">Danh mục món</label>
                        <select
                          id="edit-dish-category"
                          className="select"
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                        >
                          {editCategoryOptions.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor="edit-place-type">Kiểu quán</label>
                        <select
                          id="edit-place-type"
                          className="select"
                          value={editPlaceTypeChoice}
                          onChange={(e) => setEditPlaceTypeChoice(e.target.value)}
                        >
                          {PLACE_TYPE_PRESETS.map((pt) => (
                            <option key={pt} value={pt}>
                              {pt}
                            </option>
                          ))}
                          <option value={CUSTOM_PLACE_TYPE_VALUE}>Khác (tự nhập)</option>
                        </select>
                      </div>
                      {editPlaceTypeChoice === CUSTOM_PLACE_TYPE_VALUE ? (
                        <div className="field">
                          <label htmlFor="edit-place-type-custom">Tự nhập kiểu quán</label>
                          <input
                            id="edit-place-type-custom"
                            className="input"
                            value={editCustomPlaceType}
                            onChange={(e) => setEditCustomPlaceType(e.target.value)}
                            placeholder="VD: Quán sân vườn"
                          />
                        </div>
                      ) : null}
                      <div className="field">
                        <label htmlFor="edit-district">Quận / Huyện</label>
                        <select
                          id="edit-district"
                          className="select"
                          value={editDistrict}
                          onChange={(e) => setEditDistrict(e.target.value)}
                        >
                          {editDistrictOptions.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label htmlFor="edit-address">Địa chỉ</label>
                        <input
                          id="edit-address"
                          className="input"
                          value={editAddress}
                          onChange={(e) => setEditAddress(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="edit-reference-price">Giá tham khảo (VND)</label>
                        <input
                          id="edit-reference-price"
                          className="input tabular-nums"
                          type="number"
                          min={1}
                          value={editRefPrice}
                          onChange={(e) => setEditRefPrice(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="edit-user-price">Giá thực tế (VND)</label>
                        <input
                          id="edit-user-price"
                          className="input tabular-nums"
                          type="number"
                          min={1}
                          placeholder="Để trống nếu dùng giá tham khảo"
                          value={editUserPrice}
                          onChange={(e) => setEditUserPrice(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="edit-discount">Giảm giá (%)</label>
                        <input
                          id="edit-discount"
                          className="input tabular-nums"
                          type="number"
                          min={0}
                          max={90}
                          value={editDiscount}
                          onChange={(e) => setEditDiscount(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="edit-rating">Điểm đánh giá (1 - 5)</label>
                        <input
                          id="edit-rating"
                          className="input tabular-nums"
                          type="number"
                          step="0.1"
                          min={1}
                          max={5}
                          value={editRating}
                          onChange={(e) => setEditRating(e.target.value)}
                        />
                      </div>
                      <div className="field field-span-full">
                        <span className="field-label-text">Bữa ăn phù hợp</span>
                        <div className="meal-checks-row">
                          {MEAL_TIME_OPTIONS.map((opt) => (
                            <label key={opt.value} className="check-pill">
                              <input
                                type="checkbox"
                                checked={editMealTimes.includes(opt.value)}
                                onChange={() => toggleEditMealTime(opt.value)}
                              />
                              <span>{opt.label}</span>
                            </label>
                          ))}
                          <label className="check-pill">
                            <input
                              type="checkbox"
                              checked={editIsFavorite}
                              onChange={(e) => setEditIsFavorite(e.target.checked)}
                            />
                            <span>Quán ruột</span>
                          </label>
                        </div>
                      </div>
                      <div className="field field-span-full">
                        <label htmlFor="edit-maps-url">Link Google Map</label>
                        <input
                          id="edit-maps-url"
                          className="input"
                          value={editMapsUrl}
                          onChange={(e) => setEditMapsUrl(e.target.value)}
                          placeholder="https://maps.google.com/..."
                        />
                      </div>
                      <div className="field field-span-full">
                        <label htmlFor="edit-note">Ghi chú cá nhân</label>
                        <input
                          id="edit-note"
                          className="input"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          placeholder="VD: Nước dùng đậm đà"
                        />
                      </div>
                    </div>

                    {actionError ? (
                      <p className="inline-error-msg" role="alert">
                        {actionError}
                      </p>
                    ) : null}

                    <div className="card-actions place-popped-actions">
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={isSavingEdit}
                      >
                        {isSavingEdit ? "Đang lưu..." : "Lưu cập nhật"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline"
                        disabled={isSavingEdit}
                        onClick={() => {
                          setActionError(null);
                          setModalMode("actions");
                        }}
                      >
                        Quay lại
                      </button>
                    </div>
                  </form>
                ) : null}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
