export type RarityTier = "common" | "rare" | "epic" | "legendary";
export type MealTime = "sang" | "trua" | "toi" | "an_vat" | "dem";

export interface PlaceItem {
  id: string;
  name: string;
  dish_name: string;
  dish_category: string;
  place_type?: string;
  city: string;
  district: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  rating: number;
  review_count: number;
  reference_price: number;
  user_price?: number | null;
  effective_price: number;
  discount_percent: number;
  user_note: string;
  is_favorite: boolean;
  meal_times: MealTime[];
  google_maps_url: string;
  source: "google_maps_crawler" | "manual" | "seed_can_tho";
  rarity: RarityTier;
  skin_name: string;
  is_locked_3d: boolean;
  unlock_at?: string | null;
  updated_at: string;
}

export interface PlaceUpdatePayload {
  name?: string;
  dish_name?: string;
  dish_category?: string;
  place_type?: string;
  district?: string;
  address?: string;
  rating?: number;
  reference_price?: number;
  user_price?: number | null;
  discount_percent?: number;
  meal_times?: MealTime[];
  user_note?: string;
  is_favorite?: boolean;
  google_maps_url?: string;
}

export interface DrawnCard {
  slot: number;
  place: PlaceItem;
  rarity: RarityTier;
  skin_name: string;
  corner_glow_hex: string;
  discount_badge: string;
  selection_weight: number;
}

export interface RollDrawResponse {
  cards: DrawnCard[];
  excluded_locked_count: number;
  total_eligible_pool: number;
  algorithm_note: string;
}

export interface RollHistoryItem {
  id: string;
  place_id: string;
  place_name: string;
  dish_name: string;
  dish_category: string;
  district: string;
  effective_price: number;
  rarity: RarityTier;
  committed_at: string;
  unlock_at: string;
  unlocked_early: boolean;
  is_active_lock: boolean;
}

export interface CrawlGoogleMapsResponse {
  query: string;
  district: string;
  crawled_count: number;
  inserted_count: number;
  updated_count: number;
  mode: "live_google_maps" | "can_tho_curated_index";
  places: PlaceItem[];
}
