export type RarityTier = "common" | "rare" | "epic" | "legendary";

export interface MobileCardState {
  slot: number;
  placeId: string;
  name: string;
  dishName: string;
  district: string;
  effectivePrice: number;
  discountPercent: number;
  rarity: RarityTier;
  cornerGlowHex: string;
  isRevealed: boolean;
}

export function getRarityCornerGlow(rarity: RarityTier): string {
  switch (rarity) {
    case "legendary":
      return "#F59E0B";
    case "epic":
      return "#A855F7";
    case "rare":
      return "#38BDF8";
    default:
      return "#34D399";
  }
}
