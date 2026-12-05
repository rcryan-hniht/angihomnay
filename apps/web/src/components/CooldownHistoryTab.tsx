import { useState } from "react";
import type { RollHistoryItem } from "../types";

interface Props {
  history: RollHistoryItem[];
  onUnlockEarly: (historyId: string) => Promise<void>;
}

export function CooldownHistoryTab({ history, onUnlockEarly }: Props) {
  const [unlockingId, setUnlockingId] = useState<string | null>(null);

  const handleUnlock = async (historyId: string) => {
    if (unlockingId !== null) return;
    setUnlockingId(historyId);
    try {
      await onUnlockEarly(historyId);
    } finally {
      setUnlockingId(null);
    }
  };

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Lịch sử đã ăn (tạm nghỉ 3 ngày)</h2>
        {history.length > 0 ? (
          <span className="pill pill-neutral tabular-nums">{history.length} mục</span>
        ) : null}
      </div>
      {history.length === 0 ? (
        <div className="empty-state">
          Chưa có quán nào đã ăn gần đây. Khi bạn bấm &quot;Chốt ăn món này&quot; trên thẻ đã mở, quán đó sẽ tạm nghỉ 3 ngày để không bị lặp món.
        </div>
      ) : (
        <div className="places-grid">
          {history.map((item) => (
            <article key={item.id} className="place-card">
              <div className="place-card-head">
                <strong>{item.place_name}</strong>
                <strong className="tabular-nums">
                  {item.effective_price.toLocaleString("vi-VN")} đ
                </strong>
              </div>
              <div className="place-card-meta">
                <span>
                  {item.dish_name} · {item.dish_category} · {item.district}
                </span>
              </div>
              <div className="place-card-meta tabular-nums">
                <span>Đã ăn lúc: {new Date(item.committed_at).toLocaleString("vi-VN")}</span>
              </div>
              <div className="place-card-meta tabular-nums">
                <span>Ăn lại từ: {new Date(item.unlock_at).toLocaleString("vi-VN")}</span>
              </div>
              <div className="place-card-meta">
                <span className={`rarity-pill rarity-${item.rarity}`}>
                  {item.rarity}
                </span>
                <span className={`pill ${item.is_active_lock ? "pill-warn" : "pill-neutral"}`}>
                  {item.is_active_lock ? "Đã ăn · Nghỉ 3 ngày" : "Sẵn sàng ăn lại"}
                </span>
              </div>
              {item.is_active_lock ? (
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={unlockingId !== null}
                  onClick={() => void handleUnlock(item.id)}
                >
                  Cho phép ăn lại sớm
                </button>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
