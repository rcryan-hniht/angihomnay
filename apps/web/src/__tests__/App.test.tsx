import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "../App";
import * as api from "../api";
import type { PlaceItem, RollDrawResponse, RollHistoryItem } from "../types";

vi.mock("../api", () => ({
  drawSixCards: vi.fn(),
  fetchPlaces: vi.fn(),
  fetchRollHistory: vi.fn(),
  commitRollChoice: vi.fn(),
  crawlGoogleMapsCanTho: vi.fn(),
  createManualPlace: vi.fn(),
  unlockHistoryEarly: vi.fn(),
  updatePlace: vi.fn(),
  updatePlacePriceAndNote: vi.fn(),
  deletePlace: vi.fn(),
}));

const samplePlace: PlaceItem = {
  id: "place-1",
  name: "Bún Cá Châu Đốc Cô Tư",
  dish_name: "Bún cá",
  dish_category: "Bún/Phở",
  place_type: "Quán ăn",
  city: "Cần Thơ",
  district: "Ninh Kiều",
  address: "123 Đường 30/4",
  rating: 4.7,
  review_count: 120,
  reference_price: 35000,
  effective_price: 35000,
  discount_percent: 0,
  user_note: "Nước lèo thanh",
  is_favorite: false,
  meal_times: ["sang", "trua"],
  google_maps_url: "https://maps.google.com/?q=1",
  source: "seed_can_tho",
  rarity: "rare",
  skin_name: "Thẻ Xanh Bạc",
  is_locked_3d: false,
  updated_at: "2026-11-21T00:00:00Z",
};

const sampleDrawResponse: RollDrawResponse = {
  cards: [
    {
      slot: 1,
      place: samplePlace,
      rarity: "rare",
      skin_name: "Thẻ Xanh Bạc",
      corner_glow_hex: "#154c5e",
      discount_badge: "",
      selection_weight: 1,
    },
  ],
  excluded_locked_count: 2,
  total_eligible_pool: 14,
  algorithm_note: "Không trùng món trong 72 giờ",
};

const sampleHistoryItem: RollHistoryItem = {
  id: "hist-1",
  place_id: "place-2",
  place_name: "Cơm Tấm Tài",
  dish_name: "Cơm tấm sườn bì",
  dish_category: "Cơm",
  district: "Ninh Kiều",
  effective_price: 40000,
  rarity: "common",
  committed_at: "2026-11-20T12:00:00Z",
  unlock_at: "2026-11-23T12:00:00Z",
  unlocked_early: false,
  is_active_lock: true,
};

describe("App", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");

    vi.mocked(api.drawSixCards).mockResolvedValue(sampleDrawResponse);
    vi.mocked(api.fetchPlaces).mockResolvedValue([samplePlace]);
    vi.mocked(api.fetchRollHistory).mockResolvedValue([sampleHistoryItem]);
  });

  it("defaults to Light Mode when localStorage theme is unset and toggles to dark mode via floating corner button", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    await waitFor(() => {
      expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    });

    expect(container.querySelector("header.navbar")).toBeNull();

    const toggleBtn = screen.getByTestId("theme-toggle");
    await user.click(toggleBtn);

    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(localStorage.getItem("angihomnay-theme")).toBe("dark");

    await user.click(toggleBtn);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(localStorage.getItem("angihomnay-theme")).toBe("light");
  });

  it("restores dark mode when localStorage angihomnay-theme is dark", async () => {
    localStorage.setItem("angihomnay-theme", "dark");
    render(<App />);

    await waitFor(() => {
      expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    });
  });

  it("uses barless navigation chips under HeroMorphHeadline instead of a top navbar and returns via Quay lại rút thẻ", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    await waitFor(() => {
      expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    });
    expect(container.querySelector("header.navbar")).toBeNull();

    const rollHeading = screen.getByRole("heading", { level: 1, name: "Ăn Gì Hôm Nay" });
    expect(rollHeading).toHaveAttribute("data-testid", "hero-headline");
    expect(rollHeading).toHaveClass("hero-morph-h1");
    expect(screen.getByTestId("paper-plane-sprite")).toHaveClass(
      "paper-plane-sprite",
      "hero-morph-plane",
    );

    const placesChip = await screen.findByRole("button", { name: "1 quán Cần Thơ" });
    const eatenChip = screen.getByRole("button", { name: "1 quán đã ăn" });
    expect(placesChip).toBeInTheDocument();
    expect(eatenChip).toBeInTheDocument();

    // Open Kho quán via chip
    await user.click(placesChip);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Kho quán Cần Thơ");
    expect(container.textContent).not.toContain("MongoDB");
    expect(container.textContent).not.toContain("Cào dữ liệu");
    expect(container.textContent).not.toContain("Đã khóa");

    // Jump directly to Đã ăn via companion chip
    await user.click(screen.getByRole("button", { name: "1 quán đã ăn" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Đã ăn gần đây");
    expect(
      screen.getByText("1 quán đã ăn trong 3 ngày qua · tạm nghỉ để không lặp món"),
    ).toBeInTheDocument();

    // Return to roll screen via Quay lại rút thẻ
    await user.click(screen.getByRole("button", { name: "Quay lại rút thẻ" }));
    expect(
      screen.getByRole("heading", { level: 1, name: "Ăn Gì Hôm Nay" }),
    ).toBeInTheDocument();
  });

  it("never renders .toast-banner notify on commit, crawl, create, update, delete, or unlock actions", async () => {
    const user = userEvent.setup();
    vi.mocked(api.commitRollChoice).mockResolvedValueOnce({
      ...sampleHistoryItem,
      id: "hist-2",
      place_id: samplePlace.id,
      place_name: samplePlace.name,
      dish_name: samplePlace.dish_name,
    });
    vi.mocked(api.crawlGoogleMapsCanTho).mockResolvedValueOnce({
      district: "Ninh Kiều",
      query: "vịt nấu chao",
      mode: "live_google_maps",
      crawled_count: 5,
      inserted_count: 3,
      updated_count: 2,
      places: [samplePlace],
    });
    vi.mocked(api.createManualPlace).mockResolvedValueOnce({
      ...samplePlace,
      id: "place-new",
      name: "Bún Mắm Cô Năm",
    });
    vi.mocked(api.unlockHistoryEarly).mockResolvedValueOnce(undefined);

    const { container } = render(<App />);

    // Commit on roll screen -> button updates to Đã chốt, zero .toast-banner
    const card1Back = await screen.findByRole("button", { name: "Chọn thẻ số 1" });
    await user.click(card1Back);
    const commitBtn = await screen.findByRole("button", { name: "Chốt ăn món này" });
    await user.click(commitBtn);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Đã chốt · Khóa 3 ngày" }),
      ).toBeInTheDocument();
    });
    expect(container.querySelector(".toast-banner")).toBeNull();
    expect(
      screen.queryByText(/Quán này sẽ tạm nghỉ 3 ngày để không bị lặp món/i),
    ).toBeNull();

    // Open Kho quán -> crawl & create -> zero .toast-banner
    await user.click(screen.getByRole("button", { name: /quán Cần Thơ/i }));
    await user.click(screen.getByRole("button", { name: "Tìm trên Google Map" }));
    await waitFor(() => {
      expect(api.crawlGoogleMapsCanTho).toHaveBeenCalledTimes(1);
    });
    expect(container.querySelector(".toast-banner")).toBeNull();

    await user.type(screen.getByLabelText("Tên quán"), "Bún Mắm Cô Năm");
    await user.type(screen.getByLabelText("Tên món đặc trưng"), "Bún mắm");
    await user.click(screen.getByRole("button", { name: "Lưu quán" }));
    await waitFor(() => {
      expect(api.createManualPlace).toHaveBeenCalledTimes(1);
    });
    expect(container.querySelector(".toast-banner")).toBeNull();

    // Open Đã ăn -> unlock early -> zero .toast-banner
    await user.click(screen.getByRole("button", { name: /quán đã ăn/i }));
    await user.click(screen.getByRole("button", { name: "Cho phép ăn lại sớm" }));
    await waitFor(() => {
      expect(api.unlockHistoryEarly).toHaveBeenCalledWith("hist-1");
    });
    expect(container.querySelector(".toast-banner")).toBeNull();
  });

  it("updates and deletes a place from the popped 3D card in Kho quán Cần Thơ and syncs state", async () => {
    const user = userEvent.setup();
    const updatedPlace: PlaceItem = {
      ...samplePlace,
      name: "Bún Cá Cô Tư Mới",
      dish_name: "Bún cá đặc biệt",
      effective_price: 42000,
      reference_price: 42000,
    };
    vi.mocked(api.updatePlace).mockResolvedValueOnce(updatedPlace);
    vi.mocked(api.deletePlace).mockResolvedValueOnce(undefined);

    render(<App />);

    const placesChip = await screen.findByRole("button", { name: "1 quán Cần Thơ" });
    await user.click(placesChip);

    // Click place card -> popped 3D card -> Cập nhật món
    await user.click(
      screen.getByRole("button", { name: /Mở thẻ quán Bún Cá Châu Đốc Cô Tư/i }),
    );
    await user.click(await screen.findByRole("button", { name: "Cập nhật món" }));

    const poppedSlot = screen.getByTestId("place-popped-slot");
    const editNameInput = poppedSlot.querySelector("#edit-place-name") as HTMLInputElement;
    await user.clear(editNameInput);
    await user.type(editNameInput, "Bún Cá Cô Tư Mới");

    await user.click(screen.getByRole("button", { name: "Lưu cập nhật" }));

    await waitFor(() => {
      expect(api.updatePlace).toHaveBeenCalledWith(
        "place-1",
        expect.objectContaining({ name: "Bún Cá Cô Tư Mới" }),
      );
    });
    expect(
      screen.getByRole("button", { name: /Mở thẻ quán Bún Cá Cô Tư Mới/i }),
    ).toBeInTheDocument();

    const drawsBeforeDelete = vi.mocked(api.drawSixCards).mock.calls.length;

    // Re-open updated card -> Xóa món -> Xác nhận xóa -> syncs front-page deck via drawSixCards
    vi.mocked(api.fetchPlaces).mockResolvedValueOnce([]);
    await user.click(
      screen.getByRole("button", { name: /Mở thẻ quán Bún Cá Cô Tư Mới/i }),
    );
    await user.click(await screen.findByRole("button", { name: "Xóa món" }));
    await user.click(screen.getByRole("button", { name: "Xác nhận xóa" }));

    await waitFor(() => {
      expect(api.deletePlace).toHaveBeenCalledWith("place-1");
      expect(vi.mocked(api.drawSixCards).mock.calls.length).toBeGreaterThan(
        drawsBeforeDelete,
      );
    });
    expect(screen.queryByText("Bún Cá Cô Tư Mới")).toBeNull();
  });

  it("keeps filter controls and Lọc & tráo draw flow working with mocked api", async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(api.drawSixCards).toHaveBeenCalledTimes(1);
    });

    await user.selectOptions(
      screen.getByLabelText("Lọc theo quận Cần Thơ"),
      "Ninh Kiều",
    );
    await user.selectOptions(
      screen.getByLabelText("Lọc theo kiểu quán"),
      "Quán nhậu",
    );
    await user.selectOptions(screen.getByLabelText("Lọc theo bữa ăn"), "trua");
    await user.type(screen.getByPlaceholderText("Giá trần (VD: 50000)"), "45000");

    await user.click(screen.getByRole("button", { name: "Lọc & tráo" }));

    await waitFor(() => {
      expect(api.drawSixCards).toHaveBeenLastCalledWith({
        district: "Ninh Kiều",
        max_price: 45000,
        meal_time: "trua",
        place_type: "Quán nhậu",
      });
    });
  });

  it("includes custom place_type values from places in the Kiểu quán roll filter dropdown and surfaces mutation errors inline without .toast-banner", async () => {
    const user = userEvent.setup();
    vi.mocked(api.fetchPlaces).mockResolvedValue([
      samplePlace,
      {
        ...samplePlace,
        id: "place-custom",
        name: "Xe Đẩy Bánh Tráng",
        place_type: "Xe đẩy vỉa hè",
      },
    ]);
    vi.mocked(api.commitRollChoice).mockRejectedValueOnce(
      new Error("Không thể chốt món lúc này"),
    );

    const { container } = render(<App />);

    const placeTypeSelect = screen.getByLabelText("Lọc theo kiểu quán");
    await waitFor(() => {
      expect(
        screen.getByRole("option", { name: "Xe đẩy vỉa hè" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("option", { name: "Ô Môn" })).toBeInTheDocument();
      expect(screen.getByRole("option", { name: "Thốt Nốt" })).toBeInTheDocument();
    });

    await user.selectOptions(placeTypeSelect, "Xe đẩy vỉa hè");
    expect(placeTypeSelect).toHaveValue("Xe đẩy vỉa hè");

    const maxPriceInput = screen.getByPlaceholderText("Giá trần (VD: 50000)");
    expect(maxPriceInput).toHaveAttribute("min", "1");
    await user.type(maxPriceInput, "0");
    await user.click(screen.getByRole("button", { name: "Lọc & tráo" }));
    await waitFor(() => {
      expect(api.drawSixCards).toHaveBeenLastCalledWith({
        district: "Tất cả",
        max_price: null,
        meal_time: null,
        place_type: "Xe đẩy vỉa hè",
      });
    });

    const card1Back = screen.getByRole("button", { name: "Chọn thẻ số 1" });
    await user.click(card1Back);
    const commitBtn = await screen.findByRole("button", { name: "Chốt ăn món này" });
    await user.click(commitBtn);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Không thể chốt món lúc này");
    });
    expect(container.querySelector(".toast-banner")).toBeNull();
  });

  it("locks .single-page-shell.is-roll-tab on roll screen and closes popped card on Đóng or navigating via status chip", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    const shell = await screen.findByTestId("single-page-shell");
    expect(shell).toHaveClass("single-page-shell", "is-roll-tab");
    expect(container.querySelector("#story")).toBeNull();
    expect(container.querySelector("#manifesto")).toBeNull();

    const card1Back = await screen.findByRole("button", { name: "Chọn thẻ số 1" });
    await user.click(card1Back);

    const slot1El = container.querySelector(".gacha-card-slot") as HTMLElement;
    await waitFor(() => {
      expect(slot1El).toHaveClass("is-revealed", "is-popped-center");
      expect(screen.getByTestId("wheel-center-block")).toHaveClass("is-dimmed");
    });

    await user.click(screen.getByRole("button", { name: "Đóng thẻ đang mở" }));
    expect(slot1El).not.toHaveClass("is-popped-center");
    expect(screen.getByTestId("wheel-center-block")).not.toHaveClass("is-dimmed");

    await user.click(screen.getByRole("button", { name: /quán Cần Thơ/i }));
    expect(shell).not.toHaveClass("is-roll-tab");
  });

  it("renders a floating GitHub icon link pointing to the project repository", async () => {
    render(<App />);

    const githubLink = await screen.findByTestId("github-repo-link");
    expect(githubLink).toHaveAttribute(
      "href",
      "https://github.com/rcryan-hniht/angihomnay",
    );
    expect(githubLink).toHaveAttribute("target", "_blank");
    expect(githubLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(githubLink).toHaveAttribute("aria-label", "Mã nguồn GitHub");
  });
});
