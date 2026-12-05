export type AppTab = "roll" | "places" | "history";
export type StoryJumpTarget = "top" | "process" | "wheel" | "sky" | "manifesto";

export interface NavbarProps {
  activeTab: AppTab;
  lockedCount: number;
  theme: "light" | "dark";
  isDarkNav?: boolean;
  onSelectTab: (tab: AppTab) => void;
  onToggleTheme: () => void;
  onRedraw?: () => void;
  onJumpStory?: (target: StoryJumpTarget) => void;
  onOpenWorkspace?: (tab?: AppTab) => void;
}

export function Navbar({
  activeTab,
  lockedCount,
  theme,
  isDarkNav = false,
  onSelectTab,
  onToggleTheme,
  onRedraw,
  onJumpStory,
  onOpenWorkspace,
}: NavbarProps) {
  return (
    <header className={`navbar${isDarkNav ? " is-dark-nav dark-nav" : ""}`}>
      <div className="navbar-inner">
        <button
          type="button"
          className="nav-brand"
          aria-label="AnGiHomNay trang chủ"
          onClick={() => {
            if (onJumpStory) {
              onJumpStory("top");
            } else {
              onSelectTab("roll");
            }
          }}
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 48 48"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="24" cy="12.5" r="8.5" fill="currentColor" />
            <path
              d="M6 27c6-5 13-5 18 0s12 5 18 0v6c-6 5-13 5-18 0S12 28 6 33z"
              fill="currentColor"
            />
            <path
              d="M10 39c5-3.6 10-3.6 14 0s9 3.6 14 0"
              fill="none"
              stroke="currentColor"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          </svg>
          <span>AnGiHomNay</span>
        </button>

        <nav className="nav-links" aria-label="Điều hướng chính">
          <button
            type="button"
            className="nav-link"
            aria-current={activeTab === "roll" ? "page" : undefined}
            onClick={() => onSelectTab("roll")}
          >
            Rút thẻ
          </button>

          <button
            type="button"
            className="nav-link"
            aria-current={activeTab === "places" ? "page" : undefined}
            onClick={() => onSelectTab("places")}
          >
            Quán ăn
          </button>

          <button
            type="button"
            className="nav-link"
            aria-current={activeTab === "history" ? "page" : undefined}
            aria-label={lockedCount > 0 ? `Đã ăn (${lockedCount})` : undefined}
            onClick={() => onSelectTab("history")}
          >
            <span>Đã ăn</span>
            {lockedCount > 0 ? (
              <>
                {" "}
                <span className="nav-count tabular-nums">{lockedCount}</span>
              </>
            ) : null}
          </button>
        </nav>

        {onJumpStory ? (
          <div className="nav-story-links" role="group" aria-label="Mục câu chuyện">
            <button
              type="button"
              className="nav-link nav-story-link"
              onClick={() => onJumpStory("process")}
            >
              Thuật Toán 3 Ngày
            </button>

            <button
              type="button"
              className="nav-link nav-story-link"
              onClick={() => onJumpStory("wheel")}
            >
              Kho Quán Cần Thơ
            </button>

            <button
              type="button"
              className="nav-link nav-story-link"
              onClick={() => onJumpStory("manifesto")}
            >
              Tuyên Ngôn
            </button>
          </div>
        ) : null}

        <div className="nav-actions">
          <button
            type="button"
            className="nav-cta-pill"
            onClick={() => {
              if (onRedraw) {
                onRedraw();
              } else if (onOpenWorkspace) {
                onOpenWorkspace("roll");
              } else {
                onSelectTab("roll");
              }
            }}
          >
            <span>Rút 6 Thẻ Ngay</span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 8h10M9 4l4 4-4 4" />
            </svg>
          </button>

          <button
            type="button"
            className="theme-icon-btn"
            data-testid="theme-toggle"
            onClick={onToggleTheme}
            aria-label={
              theme === "light"
                ? "Chuyển sang giao diện tối"
                : "Chuyển sang giao diện sáng"
            }
            title={theme === "light" ? "Chế độ tối" : "Chế độ sáng"}
          >
            {theme === "light" ? (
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
            ) : (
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
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
