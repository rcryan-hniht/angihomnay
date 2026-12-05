import type {
  CrawlGoogleMapsResponse,
  MealTime,
  PlaceItem,
  PlaceUpdatePayload,
  RollDrawResponse,
  RollHistoryItem,
} from "./types";

const DEFAULT_API_URL = import.meta.env.PROD ? "/api" : "http://localhost:8000";
const API_URL = (import.meta.env.VITE_API_URL || DEFAULT_API_URL).replace(
  /\/$/,
  "",
);

async function parseError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { detail?: string };
    return body.detail ?? `Lỗi HTTP ${res.status}`;
  } catch {
    return `Lỗi HTTP ${res.status}`;
  }
}

export async function drawSixCards(params: {
  district?: string;
  max_price?: number | null;
  meal_time?: MealTime | null;
  dish_category?: string;
  place_type?: string;
}): Promise<RollDrawResponse> {
  const res = await fetch(`${API_URL}/roll/draw`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      district: params.district && params.district !== "Tất cả" ? params.district : null,
      max_price: params.max_price ?? null,
      meal_time: params.meal_time ?? null,
      dish_category:
        params.dish_category && params.dish_category !== "Tất cả"
          ? params.dish_category
          : null,
      place_type:
        params.place_type && params.place_type !== "Tất cả"
          ? params.place_type
          : null,
      card_count: 6,
    }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as RollDrawResponse;
}

export async function commitRollChoice(params: {
  place_id: string;
  spent_price?: number;
  note?: string;
}): Promise<RollHistoryItem> {
  const res = await fetch(`${API_URL}/roll/commit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as RollHistoryItem;
}

export async function fetchRollHistory(): Promise<RollHistoryItem[]> {
  const res = await fetch(`${API_URL}/roll/history`);
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as RollHistoryItem[];
}

export async function unlockHistoryEarly(historyId: string): Promise<void> {
  const res = await fetch(
    `${API_URL}/roll/history/${encodeURIComponent(historyId)}`,
    { method: "DELETE" },
  );
  if (!res.ok) throw new Error(await parseError(res));
}

export async function fetchPlaces(district?: string): Promise<PlaceItem[]> {
  const q =
    district && district !== "Tất cả"
      ? `?district=${encodeURIComponent(district)}`
      : "";
  const res = await fetch(`${API_URL}/places${q}`);
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as PlaceItem[];
}

export async function updatePlace(
  placeId: string,
  payload: PlaceUpdatePayload,
): Promise<PlaceItem> {
  const res = await fetch(`${API_URL}/places/${encodeURIComponent(placeId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as PlaceItem;
}

export async function updatePlacePriceAndNote(
  placeId: string,
  payload: {
    user_price?: number;
    discount_percent?: number;
    user_note?: string;
    is_favorite?: boolean;
  },
): Promise<PlaceItem> {
  return updatePlace(placeId, payload);
}

export async function deletePlace(placeId: string): Promise<void> {
  const res = await fetch(`${API_URL}/places/${encodeURIComponent(placeId)}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error(await parseError(res));
}

export async function createManualPlace(payload: {
  name: string;
  dish_name: string;
  dish_category: string;
  place_type?: string;
  district: string;
  address: string;
  reference_price: number;
  discount_percent: number;
  user_note: string;
}): Promise<PlaceItem> {
  const res = await fetch(`${API_URL}/places`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as PlaceItem;
}

export async function crawlGoogleMapsCanTho(params: {
  query: string;
  district: string;
  limit?: number;
}): Promise<CrawlGoogleMapsResponse> {
  const res = await fetch(`${API_URL}/crawler/google-maps`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: params.query,
      district: params.district,
      city: "Cần Thơ",
      limit: params.limit ?? 6,
    }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as CrawlGoogleMapsResponse;
}
