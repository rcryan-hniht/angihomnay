import type { RarityTier } from "../types";

export const CLOUDFRONT_PREFIX =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/";

export function buildHiggsProxyUrl(sourceFile: string, width: number): string {
  const fullUrl = `${CLOUDFRONT_PREFIX}${sourceFile}`;
  return `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(fullUrl)}&w=${width}&q=85`;
}

export const STORY_ASSETS = {
  gridA: buildHiggsProxyUrl("hf_20261118_061436_77e1a13d-60a0-4746-bf7b-53b2365609f5.png", 900),
  gridB: buildHiggsProxyUrl("hf_20261118_061435_8a1828bc-a149-44ea-80fd-c4c33eef7407.png", 900),
  gridC: buildHiggsProxyUrl("hf_20261118_061433_df51e37b-d8b8-40b1-9830-01ea6c20c83d.png", 900),
  gridCChip: buildHiggsProxyUrl("hf_20261118_061433_df51e37b-d8b8-40b1-9830-01ea6c20c83d.png", 300),
  skyPlate: buildHiggsProxyUrl("hf_20261118_061434_a222c9d2-715b-44b7-873f-0548d1624211.png", 2400),
  skyVideo: `${CLOUDFRONT_PREFIX}hf_20261118_065029_a6ae2ebb-cd79-41fd-ae60-6b66fdda04ee.mp4`,
  camera: buildHiggsProxyUrl("hf_20261118_061547_10365665-40d3-4390-944f-7bcb10dc6d4a.png", 1400),
  stickerPlane: buildHiggsProxyUrl("hf_20261118_061547_979f8673-f904-4102-90a0-6458bce33bc8.png", 1200),
  stickerSheet: buildHiggsProxyUrl("hf_20261118_061547_979f8673-f904-4102-90a0-6458bce33bc8.png", 700),
} as const;

export type CropBox = readonly [number, number, number, number];

export const CROP_BOXES: {
  paperPlane: CropBox;
  conchShell: CropBox;
  pearl: CropBox;
  capsule: CropBox;
  camera: CropBox;
} = {
  paperPlane: [0.594, 0.613, 0.891, 0.816],
  conchShell: [0.109, 0.121, 0.430, 0.422],
  pearl: [0.625, 0.152, 0.863, 0.395],
  capsule: [0.094, 0.656, 0.418, 0.793],
  camera: [0.148, 0.141, 0.879, 0.809],
};

function formatPercent(value: number): string {
  return `${Number(value.toFixed(4))}%`;
}

export function computeSpriteCropStyle(
  box: CropBox,
  imageUrl: string,
): {
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
  backgroundRepeat: string;
} {
  const [x0, y0, x1, y1] = box;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const sizeX = 100 / dx;
  const sizeY = 100 / dy;
  const posX = Math.abs(1 - dx) < 1e-6 ? 0 : (x0 / (1 - dx)) * 100;
  const posY = Math.abs(1 - dy) < 1e-6 ? 0 : (y0 / (1 - dy)) * 100;

  return {
    backgroundImage: `url("${imageUrl}")`,
    backgroundSize: `${formatPercent(sizeX)} ${formatPercent(sizeY)}`,
    backgroundPosition: `${formatPercent(posX)} ${formatPercent(posY)}`,
    backgroundRepeat: "no-repeat",
  };
}

export type GridCell =
  | "A-TL"
  | "A-TR"
  | "A-BL"
  | "A-BR"
  | "B-TL"
  | "B-TR"
  | "B-BL"
  | "B-BR"
  | "C-TL"
  | "C-TR"
  | "C-BL"
  | "C-BR";

export function computeGridCellStyle(
  cell: GridCell,
  useChipWidth = false,
): {
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
  backgroundRepeat: string;
} {
  const [sheet, quad] = cell.split("-") as ["A" | "B" | "C", "TL" | "TR" | "BL" | "BR"];
  const imageUrl =
    sheet === "A"
      ? STORY_ASSETS.gridA
      : sheet === "B"
        ? STORY_ASSETS.gridB
        : useChipWidth
          ? STORY_ASSETS.gridCChip
          : STORY_ASSETS.gridC;

  const posX = quad === "TL" || quad === "BL" ? "0%" : "100%";
  const posY = quad === "TL" || quad === "TR" ? "0%" : "100%";

  return {
    backgroundImage: `url("${imageUrl}")`,
    backgroundSize: "200% 200%",
    backgroundPosition: `${posX} ${posY}`,
    backgroundRepeat: "no-repeat",
  };
}

export interface StoryCardSpec {
  index: number;
  cell: GridCell;
  name: string;
  dishName: string;
  district: string;
  placeType: string;
  priceFormatted: string;
  rating: number;
  rarity: RarityTier;
  rarityHex: string;
  skinName: string;
  userNote: string;
}

export const CAN_THO_STORY_CARDS: readonly StoryCardSpec[] = [
  {
    index: 0,
    cell: "B-BR",
    name: "Vịt Nấu Chao Thành Giao",
    dishName: "Vịt nấu chao & mì sợi",
    district: "Ninh Kiều",
    placeType: "Quán ăn",
    priceFormatted: "85.000đ",
    rating: 4.8,
    rarity: "legendary",
    rarityHex: "#F59E0B",
    skinName: "Huyền Thoại Bến Ninh Kiều",
    userNote: "Chao thơm, giá ổn cho 2 người",
  },
  {
    index: 1,
    cell: "A-TR",
    name: "Cà ri vịt Thanh Hiền",
    dishName: "Cà ri vịt chấm bánh mì & bún",
    district: "Ninh Kiều",
    placeType: "Quán ăn",
    priceFormatted: "65.000đ",
    rating: 4.5,
    rarity: "epic",
    rarityHex: "#A855F7",
    skinName: "Đặc Sản Chợ Đêm",
    userNote: "Nước cà ri béo thơm, thịt vịt mềm",
  },
  {
    index: 2,
    cell: "A-BL",
    name: "Bún mắm 178",
    dishName: "Bún mắm miền Tây thập cẩm",
    district: "Ninh Kiều",
    placeType: "Quán ăn",
    priceFormatted: "45.000đ",
    rating: 4.5,
    rarity: "epic",
    rarityHex: "#A855F7",
    skinName: "Đặc Sản Chợ Đêm",
    userNote: "Đậm vị mắm miền Tây, topping heo quay mực tôm",
  },
  {
    index: 3,
    cell: "A-BR",
    name: "Nhà của Đậu",
    dishName: "Bún đậu mắm tôm thập cẩm",
    district: "Ninh Kiều",
    placeType: "Quán ăn",
    priceFormatted: "55.000đ",
    rating: 4.6,
    rarity: "epic",
    rarityHex: "#A855F7",
    skinName: "Đặc Sản Chợ Đêm",
    userNote: "Mai test",
  },
  {
    index: 4,
    cell: "B-TL",
    name: "Lẩu bò Tròn",
    dishName: "Lẩu bò thập cẩm",
    district: "Ninh Kiều",
    placeType: "Quán nhậu",
    priceFormatted: "120.000đ",
    rating: 4.4,
    rarity: "rare",
    rarityHex: "#38BDF8",
    skinName: "Quán Ngon Cần Thơ",
    userNote: "Nước lẩu ngọt thanh, bò viên gân mềm",
  },
  {
    index: 5,
    cell: "B-TR",
    name: "Hủ tiếu Dì tư",
    dishName: "Hủ tiếu mì tươi khô xí quách",
    district: "Ninh Kiều",
    placeType: "Quán ăn",
    priceFormatted: "35.000đ",
    rating: 4.6,
    rarity: "epic",
    rarityHex: "#A855F7",
    skinName: "Đặc Sản Chợ Đêm",
    userNote: "Sợi hủ tiếu mới ra lò dai mềm, có pizza hủ tiếu",
  },
  {
    index: 6,
    cell: "C-TR",
    name: "Cơm tấm 504 (3/2)",
    dishName: "Cơm tấm sườn bì chả ốp la",
    district: "Ninh Kiều",
    placeType: "Ven đường",
    priceFormatted: "35.000đ",
    rating: 4.4,
    rarity: "rare",
    rarityHex: "#38BDF8",
    skinName: "Quán Ngon Cần Thơ",
    userNote: "Giá sinh viên, sườn nướng thơm",
  },
  {
    index: 7,
    cell: "C-TL",
    name: "Lẩu Dê Đệ Nhất",
    dishName: "Lẩu dê khoai môn & vú dê nướng",
    district: "Ninh Kiều",
    placeType: "Nhà hàng",
    priceFormatted: "130.000đ",
    rating: 4.5,
    rarity: "epic",
    rarityHex: "#A855F7",
    skinName: "Đặc Sản Chợ Đêm",
    userNote: "Thịt dê tươi mềm, lẩu khoai môn đậm đà",
  },
  {
    index: 8,
    cell: "B-BL",
    name: "Cơm tấm Thu Vân",
    dishName: "Cơm tấm sườn bì chả trứng",
    district: "Cái Răng",
    placeType: "Quán ăn",
    priceFormatted: "30.000đ",
    rating: 4.5,
    rarity: "epic",
    rarityHex: "#A855F7",
    skinName: "Đặc Sản Chợ Đêm",
    userNote: "Ngon, giá hợp lý khu Lê Bình",
  },
  {
    index: 9,
    cell: "A-TL",
    name: "Bò Nhúng Giấm Ngọc Phát",
    dishName: "Bò nhúng giấm & bò xào bơ",
    district: "Ninh Kiều",
    placeType: "Quán nhậu",
    priceFormatted: "120.000đ",
    rating: 4.7,
    rarity: "epic",
    rarityHex: "#A855F7",
    skinName: "Đặc Sản Chợ Đêm",
    userNote: "Bò mềm, xào bơ nấm kim châm cuốn bánh tráng",
  },
  {
    index: 10,
    cell: "C-BL",
    name: "Quán 51",
    dishName: "Trứng non xào ngồng tỏi sốt mắm",
    district: "Ninh Kiều",
    placeType: "Quán nhậu",
    priceFormatted: "120.000đ",
    rating: 4.5,
    rarity: "epic",
    rarityHex: "#A855F7",
    skinName: "Đặc Sản Chợ Đêm",
    userNote: "Quán lâu đời, đồ nhiều và ngon",
  },
  {
    index: 11,
    cell: "C-BR",
    name: "Cơm Gà Huỳnh Nhựt",
    dishName: "Cơm gà xối mỡ & mắm tỏi",
    district: "Ninh Kiều",
    placeType: "Quán ăn",
    priceFormatted: "35.000đ",
    rating: 4.6,
    rarity: "legendary",
    rarityHex: "#F59E0B",
    skinName: "Huyền Thoại Bến Ninh Kiều",
    userNote: "Rẻ và đỉnh, da gà giòn rụm",
  },
];

export interface PixelIconSpec {
  id: string;
  label: string;
  rows: readonly string[];
}

export const PIXEL_ICON_PALETTE: Record<"k" | "b" | "w" | "p", string> = {
  k: "#1F2430",
  b: "#7DA3BB",
  w: "#FFFFFF",
  p: "#DDAD95",
};

export const PIXEL_ICONS: readonly PixelIconSpec[] = [
  {
    id: "plane",
    label: "Máy bay giao món",
    rows: [
      "........k",
      "......kkb",
      "....kkwkb",
      "..kkwwkb.",
      "kkwwwkbb.",
      "..kkkbb..",
      "....kb...",
      "....k....",
      ".........",
    ],
  },
  {
    id: "bowl",
    label: "Tô đặc sản Cần Thơ",
    rows: [
      "...kkk...",
      "..kbwbk..",
      ".kbwbwbk.",
      "kbwbwbwbk",
      "kwbwbwbwk",
      ".kbwbwbk.",
      "..kbbbk..",
      "...kkk...",
      ".........",
    ],
  },
  {
    id: "riverboat",
    label: "Thuyền chợ nổi Cái Răng",
    rows: [
      "....k....",
      "....kb...",
      "....kbb..",
      "...wkbbb.",
      "..wwkbbb.",
      "....k....",
      "kkkkkkkkk",
      ".kpppppk.",
      "..kkkkk..",
    ],
  },
  {
    id: "beacon",
    label: "Đèn Bến Ninh Kiều",
    rows: [
      "...kkk...",
      "..kbbbk..",
      "...kwk...",
      "...kbk...",
      "...kwk...",
      "...kbk...",
      "..kwwwk..",
      "..kbbbk..",
      ".kkkkkkk.",
    ],
  },
  {
    id: "fish",
    label: "Cá linh mùa nước nổi",
    rows: [
      ".........",
      "...kkk..k",
      "..kbbbkkk",
      ".kbwbbbbk",
      "kbbbbbkkk",
      ".kbbbbk.k",
      "..kkkk...",
      ".........",
      ".........",
    ],
  },
  {
    id: "wave",
    label: "Sóng sông Hậu",
    rows: [
      ".........",
      "...kkk...",
      "..kbbbk..",
      ".kbwwbbk.",
      "kbw..kbbk",
      "kb....kbk",
      "bbbbbbbbb",
      "kkkkkkkkk",
      ".........",
    ],
  },
  {
    id: "sun",
    label: "Nắng sớm miền Tây",
    rows: [
      "....p....",
      ".p..k..p.",
      "...kpk...",
      "..kpppk..",
      "pkpppppkp",
      "..kpppk..",
      "...kpk...",
      ".p..k..p.",
      "....p....",
    ],
  },
];

export const HERO_HEADLINE_TEXT = "Ăn Gì Hôm Nay";
