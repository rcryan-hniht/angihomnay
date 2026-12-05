import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PlacesCrawlerTab } from "../PlacesCrawlerTab";
import { CooldownHistoryTab } from "../CooldownHistoryTab";
import type { PlaceItem, RollHistoryItem } from "../../types";

const samplePlaces: PlaceItem[] = [
  {
    id: "place-1",
    name: "Vịt Nấu Chao Thành Giao",
    dish_name: "Vịt nấu chao",
    dish_category: "Lẩu/Nướng",
    place_type: "Quán ăn",
    city: "Cần Thơ",
    district: "Ninh Kiều",
    address: "1/8 Lý Tự Trọng, Ninh Kiều, Cần Thơ",
    rating: 4.8,
    review_count: 340,
    reference_price: 160000,
    effective_price: 144000,
    discount_percent: 10,
    user_note: "Đi nhóm 2-4 người hợp lý",
    is_favorite: true,
    meal_times: ["toi"],
    google_maps_url: "https://maps.google.com/?q=1",
    source: "seed_can_tho",
    rarity: "legendary",
    skin_name: "Thẻ Vàng Ròng",
    is_locked_3d: false,
    updated_at: "2026-11-21T00:00:00Z",
  },
  {
    id: "place-2",
    name: "Bánh Cống Cô Út",
    dish_name: "Bánh cống",
    dish_category: "Bánh/Ăn vặt",
    place_type: "Ven đường",
    city: "Cần Thơ",
    district: "Ninh Kiều",
    address: "86/38 Lý Tự Trọng, Ninh Kiều, Cần Thơ",
    rating: 4.5,
    review_count: 210,
    reference_price: 30000,
    effective_price: 30000,
    discount_percent: 0,
    user_note: "",
    is_favorite: false,
    meal_times: ["an_vat", "toi"],
    google_maps_url: "https://maps.google.com/?q=2",
    source: "google_maps_crawler",
    rarity: "rare",
    skin_name: "Thẻ Xanh Bạc",
    is_locked_3d: true,
    updated_at: "2026-11-21T00:00:00Z",
  },
];

const sampleHistory: RollHistoryItem[] = [
  {
    id: "hist-1",
    place_id: "place-2",
    place_name: "Bánh Cống Cô Út",
    dish_name: "Bánh cống",
    dish_category: "Bánh/Ăn vặt",
    district: "Ninh Kiều",
    effective_price: 30000,
    rarity: "rare",
    committed_at: "2026-11-20T12:00:00Z",
    unlock_at: "2026-11-23T12:00:00Z",
    unlocked_early: false,
    is_active_lock: true,
  },
  {
    id: "hist-2",
    place_id: "place-1",
    place_name: "Vịt Nấu Chao Thành Giao",
    dish_name: "Vịt nấu chao",
    dish_category: "Lẩu/Nướng",
    district: "Ninh Kiều",
    effective_price: 144000,
    rarity: "legendary",
    committed_at: "2026-11-15T18:30:00Z",
    unlock_at: "2026-11-18T18:30:00Z",
    unlocked_early: true,
    is_active_lock: false,
  },
];

describe("PlacesCrawlerTab", () => {
  const onCrawl = vi.fn().mockResolvedValue(undefined);
  const onCreatePlace = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders accessible labels and natural Vietnamese headings with zero technical jargon", () => {
    const { container } = render(
      <PlacesCrawlerTab
        places={samplePlaces}
        onCrawl={onCrawl}
        onCreatePlace={onCreatePlace}
      />,
    );

    expect(
      screen.getByRole("heading", { level: 2, name: "Tìm quán trên Google Map (Cần Thơ)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Kho quán ăn Cần Thơ" }),
    ).toBeInTheDocument();

    expect(screen.getByLabelText("Từ khóa Google Map")).toBeInTheDocument();
    expect(screen.getByLabelText("Quận / Huyện ưu tiên")).toBeInTheDocument();
    expect(screen.getByLabelText("Tên quán")).toBeInTheDocument();
    expect(screen.getByLabelText("Tên món đặc trưng")).toBeInTheDocument();
    expect(screen.getByLabelText("Danh mục món")).toBeInTheDocument();
    expect(screen.getByLabelText("Kiểu quán")).toBeInTheDocument();
    expect(screen.getByLabelText("Quận / Huyện")).toBeInTheDocument();
    expect(screen.getByLabelText("Giá tham khảo (VND)")).toBeInTheDocument();
    expect(screen.getByLabelText("Giảm giá (%)")).toBeInTheDocument();
    expect(screen.getByLabelText("Địa chỉ")).toBeInTheDocument();
    expect(screen.getByLabelText("Ghi chú cá nhân")).toBeInTheDocument();

    const text = container.textContent ?? "";
    expect(text).not.toContain("MongoDB");
    expect(text).not.toContain("Cào dữ liệu");
    expect(text).not.toContain("Google Maps Crawler");
    expect(text).not.toContain("Đã khóa");
  });

  it("submits Google Map search query and district calling onCrawl", async () => {
    const user = userEvent.setup();
    render(
      <PlacesCrawlerTab
        places={samplePlaces}
        onCrawl={onCrawl}
        onCreatePlace={onCreatePlace}
      />,
    );

    const queryInput = screen.getByLabelText("Từ khóa Google Map");
    await user.clear(queryInput);
    await user.type(queryInput, "bún tôm khô Cái Răng Cần Thơ");
    await user.selectOptions(screen.getByLabelText("Quận / Huyện ưu tiên"), "Cái Răng");
    await user.click(screen.getByRole("button", { name: "Tìm trên Google Map" }));

    await waitFor(() => {
      expect(onCrawl).toHaveBeenCalledWith("bún tôm khô Cái Răng Cần Thơ", "Cái Răng");
    });
  });

  it("submits manual place form calling onCreatePlace and clears inputs", async () => {
    const user = userEvent.setup();
    render(
      <PlacesCrawlerTab
        places={samplePlaces}
        onCrawl={onCrawl}
        onCreatePlace={onCreatePlace}
      />,
    );

    await user.type(screen.getByLabelText("Tên quán"), "Bún Bò Huỳnh Châu");
    await user.type(screen.getByLabelText("Tên món đặc trưng"), "Bún bò đặc biệt");
    await user.selectOptions(screen.getByLabelText("Danh mục món"), "Bún/Phở");
    await user.selectOptions(screen.getByLabelText("Kiểu quán"), "Quán nhậu");
    await user.selectOptions(screen.getByLabelText("Quận / Huyện"), "Bình Thủy");

    const priceInput = screen.getByLabelText("Giá tham khảo (VND)");
    await user.clear(priceInput);
    await user.type(priceInput, "45000");

    const discountInput = screen.getByLabelText("Giảm giá (%)");
    await user.clear(discountInput);
    await user.type(discountInput, "15");

    await user.type(screen.getByLabelText("Địa chỉ"), "12 Cách Mạng Tháng 8");
    await user.type(screen.getByLabelText("Ghi chú cá nhân"), "Nước dùng đậm đà");

    await user.click(screen.getByRole("button", { name: "Lưu quán" }));

    await waitFor(() => {
      expect(onCreatePlace).toHaveBeenCalledWith({
        name: "Bún Bò Huỳnh Châu",
        dish_name: "Bún bò đặc biệt",
        dish_category: "Bún/Phở",
        place_type: "Quán nhậu",
        district: "Bình Thủy",
        address: "12 Cách Mạng Tháng 8",
        reference_price: 45000,
        discount_percent: 15,
        user_note: "Nước dùng đậm đà",
      });
    });

    expect(screen.getByLabelText("Tên quán")).toHaveValue("");
    expect(screen.getByLabelText("Tên món đặc trưng")).toHaveValue("");
  }, 10_000);

  it("supports Khác (tự nhập) custom free-text place_type and renders place_type on cards", async () => {
    const user = userEvent.setup();
    render(
      <PlacesCrawlerTab
        places={samplePlaces}
        onCrawl={onCrawl}
        onCreatePlace={onCreatePlace}
      />,
    );

    expect(screen.getAllByText("Ven đường").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByLabelText("Tự nhập kiểu quán")).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Kiểu quán"), "__custom__");
    const customInput = screen.getByLabelText("Tự nhập kiểu quán");
    expect(customInput).toBeInTheDocument();

    await user.type(screen.getByLabelText("Tên quán"), "Bánh Tráng Cô Ba");
    await user.type(screen.getByLabelText("Tên món đặc trưng"), "Bánh tráng trộn");
    await user.type(customInput, "  Xe đẩy vỉa hè  ");
    await user.click(screen.getByRole("button", { name: "Lưu quán" }));

    await waitFor(() => {
      expect(onCreatePlace).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Bánh Tráng Cô Ba",
          place_type: "Xe đẩy vỉa hè",
        }),
      );
    });
  });

  it("renders places with tabular prices, rarity pills, natural status pills, outline SVG rating, and zero emojis or inline styles", () => {
    const { container } = render(
      <PlacesCrawlerTab
        places={samplePlaces}
        onCrawl={onCrawl}
        onCreatePlace={onCreatePlace}
      />,
    );

    const text = container.textContent ?? "";
    expect(text).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(text).not.toContain("\u2014");
    expect(container.querySelectorAll("[style]")).toHaveLength(0);

    const cards = container.querySelectorAll(".places-grid .place-card");
    expect(cards).toHaveLength(2);

    expect(container.querySelector(".rarity-pill.rarity-legendary")).toBeInTheDocument();
    expect(container.querySelector(".rarity-pill.rarity-rare")).toBeInTheDocument();
    expect(container.querySelector(".pill.pill-pos")).toHaveTextContent("Sẵn sàng");
    expect(container.querySelector(".pill.pill-warn")).toHaveTextContent("Đã ăn · Nghỉ 3 ngày");

    const priceEls = container.querySelectorAll(".place-card-head .tabular-nums");
    expect(priceEls).toHaveLength(2);
    expect(priceEls[0]).toHaveTextContent("144.000 đ");

    const svgs = container.querySelectorAll("svg");
    expect(svgs.length).toBeGreaterThanOrEqual(2);
    for (const svg of svgs) {
      expect(svg).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("renders empty-state with natural Vietnamese copy when places list is empty", () => {
    const { container } = render(
      <PlacesCrawlerTab
        places={[]}
        onCrawl={onCrawl}
        onCreatePlace={onCreatePlace}
      />,
    );

    const emptyState = container.querySelector(".empty-state");
    expect(emptyState).toBeInTheDocument();
    expect(emptyState?.textContent).toContain("tìm trên Google Map");
    expect(emptyState?.textContent).not.toContain("cào dữ liệu");
  });

  it("falls back invalid 0 price to 35000, enforces min/max bounds (min=1 price, 0..90 discount), shows saving label, and guards against double-submit", async () => {
    const user = userEvent.setup();
    let resolveCreate: (() => void) | undefined;
    const pendingCreate = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveCreate = resolve;
        }),
    );

    render(
      <PlacesCrawlerTab
        places={samplePlaces}
        onCrawl={onCrawl}
        onCreatePlace={pendingCreate}
      />,
    );

    const priceInput = screen.getByLabelText("Giá tham khảo (VND)");
    const discountInput = screen.getByLabelText("Giảm giá (%)");
    expect(priceInput).toHaveAttribute("min", "1");
    expect(discountInput).toHaveAttribute("min", "0");
    expect(discountInput).toHaveAttribute("max", "90");

    await user.type(screen.getByLabelText("Tên quán"), "Quán Trứng Vịt Lộn");
    await user.type(screen.getByLabelText("Tên món đặc trưng"), "Hột vịt lộn");
    await user.clear(priceInput);
    await user.type(priceInput, "0");
    await user.clear(discountInput);
    await user.type(discountInput, "0");

    const submitBtn = screen.getByRole("button", { name: "Lưu quán" });
    fireEvent.submit(submitBtn.closest("form")!);

    expect(submitBtn).toBeDisabled();
    expect(submitBtn).toHaveTextContent("Đang lưu...");
    fireEvent.submit(submitBtn.closest("form")!);
    expect(pendingCreate).toHaveBeenCalledTimes(1);
    expect(pendingCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Quán Trứng Vịt Lộn",
        reference_price: 35000,
        discount_percent: 0,
      }),
    );

    resolveCreate?.();
    await waitFor(() => {
      expect(submitBtn).not.toBeDisabled();
      expect(submitBtn).toHaveTextContent("Lưu quán");
    });

    await user.type(screen.getByLabelText("Tên quán"), "Quán Bún Đậu");
    await user.type(screen.getByLabelText("Tên món đặc trưng"), "Bún đậu");
    await user.clear(discountInput);
    await user.type(discountInput, "150");
    fireEvent.submit(submitBtn.closest("form")!);

    await waitFor(() => {
      expect(pendingCreate).toHaveBeenLastCalledWith(
        expect.objectContaining({
          name: "Quán Bún Đậu",
          discount_percent: 90,
        }),
      );
    });
    resolveCreate?.();
    await waitFor(() => {
      expect(submitBtn).not.toBeDisabled();
    });
  });

  it("opens popped 3D card after 170ms press-down (.is-pressing) when clicking a place card, showing Cập nhật món and Xóa món and closing on Escape", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <PlacesCrawlerTab
        places={samplePlaces}
        onCrawl={onCrawl}
        onCreatePlace={onCreatePlace}
      />,
    );

    const firstCard = screen.getByRole("button", {
      name: /Vịt Nấu Chao Thành Giao/i,
    });
    await user.click(firstCard);

    expect(firstCard).toHaveClass("is-pressing");

    await waitFor(() => {
      expect(screen.getByTestId("place-popped-slot")).toHaveClass(
        "gacha-card-slot",
        "is-revealed",
        "is-popped-center",
      );
    });
    expect(firstCard).not.toHaveClass("is-ghost");
    expect(
      container.querySelector(".place-popped-slot .paper-peel-sheet"),
    ).not.toBeNull();
    expect(
      container.querySelector(".place-popped-slot .diagonal-slash"),
    ).not.toBeNull();
    expect(screen.getByRole("button", { name: "Cập nhật món" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xóa món" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("place-popped-slot")).toBeNull();
    expect(firstCard).not.toHaveClass("is-ghost");
  });

  it("updates all fields of a place when choosing Cập nhật món and submitting the edit form", async () => {
    const user = userEvent.setup();
    const onUpdatePlace = vi.fn().mockResolvedValue(undefined);

    render(
      <PlacesCrawlerTab
        places={samplePlaces}
        onCrawl={onCrawl}
        onCreatePlace={onCreatePlace}
        onUpdatePlace={onUpdatePlace}
      />,
    );

    await user.click(
      screen.getByRole("button", { name: /Vịt Nấu Chao Thành Giao/i }),
    );
    const editBtn = await screen.findByRole("button", { name: "Cập nhật món" });
    await user.click(editBtn);

    const editDialog = screen.getByTestId("place-popped-slot");
    const withinCard = {
      getByLabelText: (label: string) => {
        const el = Array.from(editDialog.querySelectorAll("label")).find(
          (l) => l.textContent?.trim() === label,
        );
        if (!el) throw new Error(`Missing label: ${label}`);
        const htmlFor = el.getAttribute("for");
        return (htmlFor ? editDialog.querySelector(`#${htmlFor}`) : el.querySelector("input,select,textarea")) as HTMLElement;
      },
    };

    const nameInput = withinCard.getByLabelText("Tên quán");
    await user.clear(nameInput);
    await user.type(nameInput, "Vịt Nấu Chao Thành Giao Mới");

    const dishInput = withinCard.getByLabelText("Tên món đặc trưng");
    await user.clear(dishInput);
    await user.type(dishInput, "Vịt nấu chao đặc biệt");

    await user.selectOptions(withinCard.getByLabelText("Danh mục món"), "Món nước");
    await user.selectOptions(withinCard.getByLabelText("Kiểu quán"), "__custom__");

    const customTypeInput = withinCard.getByLabelText("Tự nhập kiểu quán");
    await user.clear(customTypeInput);
    await user.type(customTypeInput, "Quán sân vườn");

    await user.selectOptions(withinCard.getByLabelText("Quận / Huyện"), "Cái Răng");

    const addressInput = withinCard.getByLabelText("Địa chỉ");
    await user.clear(addressInput);
    await user.type(addressInput, "99 Lê Bình, Cái Răng");

    const refPriceInput = withinCard.getByLabelText("Giá tham khảo (VND)");
    await user.clear(refPriceInput);
    await user.type(refPriceInput, "175000");

    const userPriceInput = withinCard.getByLabelText("Giá thực tế (VND)");
    await user.clear(userPriceInput);

    const discountInput = withinCard.getByLabelText("Giảm giá (%)");
    await user.clear(discountInput);
    await user.type(discountInput, "15");

    const ratingInput = withinCard.getByLabelText("Điểm đánh giá (1 - 5)");
    await user.clear(ratingInput);
    await user.type(ratingInput, "4.9");

    await user.click(screen.getByRole("checkbox", { name: "Bữa trưa" }));
    await user.click(screen.getByRole("checkbox", { name: "Quán ruột" }));

    const mapsInput = withinCard.getByLabelText("Link Google Map");
    await user.clear(mapsInput);
    await user.type(mapsInput, "https://maps.google.com/?cid=777");

    const noteInput = withinCard.getByLabelText("Ghi chú cá nhân");
    await user.clear(noteInput);
    await user.type(noteInput, "Chao béo thơm");

    await user.click(screen.getByRole("button", { name: "Lưu cập nhật" }));

    await waitFor(() => {
      expect(onUpdatePlace).toHaveBeenCalledWith("place-1", {
        name: "Vịt Nấu Chao Thành Giao Mới",
        dish_name: "Vịt nấu chao đặc biệt",
        dish_category: "Món nước",
        place_type: "Quán sân vườn",
        district: "Cái Răng",
        address: "99 Lê Bình, Cái Răng",
        reference_price: 175000,
        user_price: null,
        discount_percent: 15,
        rating: 4.9,
        meal_times: ["toi", "trua"],
        is_favorite: false,
        google_maps_url: "https://maps.google.com/?cid=777",
        user_note: "Chao béo thơm",
      });
    });

    expect(screen.queryByTestId("place-popped-slot")).toBeNull();
  }, 15_000);

  it("requires confirmation before deleting a place via Xóa món and surfaces inline error if deletion fails", async () => {
    const user = userEvent.setup();
    const onDeletePlace = vi
      .fn()
      .mockRejectedValueOnce(new Error("Không thể xóa lúc này"))
      .mockResolvedValueOnce(undefined);

    render(
      <PlacesCrawlerTab
        places={samplePlaces}
        onCrawl={onCrawl}
        onCreatePlace={onCreatePlace}
        onDeletePlace={onDeletePlace}
      />,
    );

    await user.click(screen.getByRole("button", { name: /Bánh Cống Cô Út/i }));
    const deleteBtn = await screen.findByRole("button", { name: "Xóa món" });
    await user.click(deleteBtn);

    expect(onDeletePlace).not.toHaveBeenCalled();
    const confirmBtn = screen.getByRole("button", { name: "Xác nhận xóa" });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Không thể xóa lúc này");
    });
    expect(screen.getByTestId("place-popped-slot")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Xác nhận xóa" }));
    await waitFor(() => {
      expect(onDeletePlace).toHaveBeenCalledTimes(2);
      expect(onDeletePlace).toHaveBeenLastCalledWith("place-2");
    });
    expect(screen.queryByTestId("place-popped-slot")).toBeNull();
  });

  it("renders Google Map search results directly beneath the search bar and filters Kho quán ăn Cần Thơ by keyword", async () => {
    const user = userEvent.setup();
    const crawledPlace: PlaceItem = {
      ...samplePlaces[0],
      id: "place-lau-bo-tron",
      name: "Lẩu Bò Tròn",
      dish_name: "Lẩu Bò Tròn",
      dish_category: "Lẩu/Nướng",
      place_type: "Quán nhậu",
      address: "251/38A Đ. Trần Ngọc Quế, Ninh Kiều, Cần Thơ",
      rating: 4.0,
      reference_price: 120000,
      effective_price: 120000,
    };
    const crawlMock = vi.fn().mockResolvedValue({
      query: "lẩu bò tròn",
      district: "Ninh Kiều",
      crawled_count: 1,
      inserted_count: 1,
      updated_count: 0,
      mode: "live_google_maps" as const,
      places: [crawledPlace],
    });

    render(
      <PlacesCrawlerTab
        places={[crawledPlace, ...samplePlaces]}
        onCrawl={crawlMock}
        onCreatePlace={onCreatePlace}
      />,
    );

    const queryInput = screen.getByLabelText("Từ khóa Google Map");
    await user.clear(queryInput);
    await user.type(queryInput, "lẩu bò tròn");
    await user.click(screen.getByRole("button", { name: "Tìm trên Google Map" }));

    const resultsGrid = await screen.findByTestId("crawl-results-grid");
    expect(resultsGrid).toHaveTextContent("Lẩu Bò Tròn");
    expect(resultsGrid).toHaveTextContent("251/38A Đ. Trần Ngọc Quế");

    // Instant filter in Kho quán ăn Cần Thơ
    const localFilter = screen.getByLabelText("Tìm nhanh trong kho quán");
    await user.type(localFilter, "Bánh Cống");
    const khoCards = document.querySelectorAll("[data-testid='saved-places-grid'] .place-card");
    expect(khoCards).toHaveLength(1);
    expect(khoCards[0]).toHaveTextContent("Bánh Cống Cô Út");
  });
});

describe("CooldownHistoryTab", () => {
  const onUnlockEarly = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders clean empty-state and natural heading when history is empty", () => {
    const { container } = render(
      <CooldownHistoryTab history={[]} onUnlockEarly={onUnlockEarly} />,
    );

    expect(
      screen.getByRole("heading", { level: 2, name: "Lịch sử đã ăn (tạm nghỉ 3 ngày)" }),
    ).toBeInTheDocument();

    const emptyState = container.querySelector(".empty-state");
    expect(emptyState).toBeInTheDocument();
    expect(emptyState?.textContent).toContain("Chưa có quán nào đã ăn gần đây");
    expect(emptyState?.textContent).not.toContain("bị khóa");
    expect(container.querySelectorAll("[style]")).toHaveLength(0);
  });

  it("renders active cooldown items with natural Vietnamese labels and Cho phép ăn lại sớm button calling onUnlockEarly", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <CooldownHistoryTab history={sampleHistory} onUnlockEarly={onUnlockEarly} />,
    );

    expect(container.querySelectorAll("[style]")).toHaveLength(0);
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(text).not.toContain("\u2014");
    expect(text).not.toContain("Đã khóa");
    expect(text).not.toContain("MongoDB");

    const cards = container.querySelectorAll(".places-grid .place-card");
    expect(cards).toHaveLength(2);

    expect(container.querySelector(".place-card .pill.pill-warn")).toHaveTextContent(
      "Đã ăn · Nghỉ 3 ngày",
    );
    expect(container.querySelector(".place-card .pill.pill-neutral")).toHaveTextContent(
      "Sẵn sàng ăn lại",
    );
    expect(text).toContain("Đã ăn lúc:");
    expect(text).toContain("Ăn lại từ:");

    const unlockButtons = screen.getAllByRole("button", { name: "Cho phép ăn lại sớm" });
    expect(unlockButtons).toHaveLength(1);
    expect(unlockButtons[0]).toHaveClass("btn", "btn-outline");

    await user.click(unlockButtons[0]);
    expect(onUnlockEarly).toHaveBeenCalledWith("hist-1");
  });

  it("disables Cho phép ăn lại sớm while pending to prevent duplicate requests", async () => {
    const user = userEvent.setup();
    let resolveEarly: (() => void) | undefined;
    const pendingEarly = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveEarly = resolve;
        }),
    );

    render(
      <CooldownHistoryTab history={sampleHistory} onUnlockEarly={pendingEarly} />,
    );

    const button = screen.getByRole("button", { name: "Cho phép ăn lại sớm" });
    await user.click(button);

    expect(button).toBeDisabled();
    await user.click(button);
    expect(pendingEarly).toHaveBeenCalledTimes(1);

    resolveEarly?.();
    await waitFor(() => {
      expect(button).not.toBeDisabled();
    });
  });
});
