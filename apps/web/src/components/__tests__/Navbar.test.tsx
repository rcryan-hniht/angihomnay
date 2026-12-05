import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Navbar } from "../Navbar";

describe("Navbar", () => {
  const defaultProps = {
    activeTab: "roll" as const,
    lockedCount: 0,
    theme: "light" as const,
    onSelectTab: vi.fn(),
    onToggleTheme: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders wordmark AnGiHomNay and exact concise navigation tabs", () => {
    render(<Navbar {...defaultProps} />);

    expect(screen.getByText("AnGiHomNay")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Điều hướng chính" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rút thẻ" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quán ăn" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đã ăn" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Đã khóa/i })).not.toBeInTheDocument();
  });

  it("sets aria-current='page' only on the active tab", () => {
    const { rerender } = render(<Navbar {...defaultProps} activeTab="roll" />);

    expect(screen.getByRole("button", { name: "Rút thẻ" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Quán ăn" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("button", { name: "Đã ăn" })).not.toHaveAttribute("aria-current");

    rerender(<Navbar {...defaultProps} activeTab="places" />);
    expect(screen.getByRole("button", { name: "Rút thẻ" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("button", { name: "Quán ăn" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Đã ăn" })).not.toHaveAttribute("aria-current");

    rerender(<Navbar {...defaultProps} activeTab="history" />);
    expect(screen.getByRole("button", { name: "Đã ăn" })).toHaveAttribute("aria-current", "page");
  });

  it("shows locked count badge only when lockedCount > 0", () => {
    const { container, rerender } = render(<Navbar {...defaultProps} lockedCount={0} />);
    expect(container.querySelector(".nav-count")).toBeNull();

    rerender(<Navbar {...defaultProps} lockedCount={3} />);
    const countBadge = container.querySelector(".nav-count");
    expect(countBadge).not.toBeNull();
    expect(countBadge).toHaveTextContent("3");
    expect(screen.getByRole("button", { name: "Đã ăn (3)" })).toBeInTheDocument();
  });

  it("calls onSelectTab when brand or nav links are clicked", async () => {
    const user = userEvent.setup();
    const onSelectTab = vi.fn();
    render(<Navbar {...defaultProps} activeTab="places" onSelectTab={onSelectTab} />);

    await user.click(screen.getByRole("button", { name: /AnGiHomNay/i }));
    expect(onSelectTab).toHaveBeenCalledWith("roll");

    await user.click(screen.getByRole("button", { name: "Quán ăn" }));
    expect(onSelectTab).toHaveBeenCalledWith("places");

    await user.click(screen.getByRole("button", { name: "Đã ăn" }));
    expect(onSelectTab).toHaveBeenCalledWith("history");
  });

  it("renders NO old verbose strings, technical copy, or emoji characters and uses outline SVGs", () => {
    const { container } = render(<Navbar {...defaultProps} lockedCount={2} />);
    const text = container.textContent ?? "";

    expect(text).not.toContain("Cần Thơ Gacha");
    expect(text).not.toContain("Bàn Rút 6 Thẻ 3D");
    expect(text).not.toContain("Kho Quán Cần Thơ & Crawler");
    expect(text).not.toContain("Giao diện: Dark Gacha");
    expect(text).not.toContain("Đã khóa");
    expect(text).not.toContain("MongoDB");
    expect(text).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}★☆☀🌙]/u); // taste-skill-ignore

    const svgs = container.querySelectorAll("svg");
    expect(svgs.length).toBeGreaterThanOrEqual(2);
    for (const svg of svgs) {
      expect(svg).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("renders top-right theme icon button with accessible aria-label and triggers onToggleTheme", async () => {
    const user = userEvent.setup();
    const onToggleTheme = vi.fn();
    const { rerender } = render(
      <Navbar {...defaultProps} theme="light" onToggleTheme={onToggleTheme} />,
    );

    const toggleBtn = screen.getByTestId("theme-toggle");
    expect(toggleBtn).toHaveAttribute("aria-label", "Chuyển sang giao diện tối");
    await user.click(toggleBtn);
    expect(onToggleTheme).toHaveBeenCalledTimes(1);

    rerender(<Navbar {...defaultProps} theme="dark" onToggleTheme={onToggleTheme} />);
    expect(screen.getByTestId("theme-toggle")).toHaveAttribute(
      "aria-label",
      "Chuyển sang giao diện sáng",
    );
  });

  it("renders Tidewell 48x48 wave/sun SVG logo, story quick-jump links, and Rút 6 Thẻ Ngay CTA pill", async () => {
    const user = userEvent.setup();
    const onJumpStory = vi.fn();
    const onOpenWorkspace = vi.fn();

    const { container } = render(
      <Navbar
        {...defaultProps}
        isDarkNav
        onJumpStory={onJumpStory}
        onOpenWorkspace={onOpenWorkspace}
      />,
    );

    const header = container.querySelector("header.navbar");
    expect(header).toHaveClass("is-dark-nav");

    const logoSvg = container.querySelector('.nav-brand svg[viewBox="0 0 48 48"]');
    expect(logoSvg).not.toBeNull();
    expect(logoSvg).toHaveAttribute("aria-hidden", "true");
    expect(logoSvg!.querySelector('circle[cx="24"][cy="12.5"][r="8.5"]')).not.toBeNull();

    await user.click(screen.getByRole("button", { name: "Thuật Toán 3 Ngày" }));
    expect(onJumpStory).toHaveBeenCalledWith("process");

    await user.click(screen.getByRole("button", { name: "Kho Quán Cần Thơ" }));
    expect(onJumpStory).toHaveBeenCalledWith("wheel");

    await user.click(screen.getByRole("button", { name: "Tuyên Ngôn" }));
    expect(onJumpStory).toHaveBeenCalledWith("manifesto");

    const ctaBtn = screen.getByRole("button", { name: "Rút 6 Thẻ Ngay" });
    const ctaArrowPath = ctaBtn.querySelector('svg path[d="M3 8h10M9 4l4 4-4 4"]');
    expect(ctaArrowPath).not.toBeNull();

    await user.click(ctaBtn);
    expect(onOpenWorkspace).toHaveBeenCalledWith("roll");
  });

  it("omits story jump links in single-page mode and calls onRedraw when CTA pill is clicked", async () => {
    const user = userEvent.setup();
    const onRedraw = vi.fn();
    const { container } = render(<Navbar {...defaultProps} onRedraw={onRedraw} />);

    expect(container.querySelector(".nav-story-links")).toBeNull();

    const ctaBtn = screen.getByRole("button", { name: "Rút 6 Thẻ Ngay" });
    await user.click(ctaBtn);
    expect(onRedraw).toHaveBeenCalledTimes(1);
  });
});
