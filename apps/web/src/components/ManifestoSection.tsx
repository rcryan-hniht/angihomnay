import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CROP_BOXES, STORY_ASSETS, computeSpriteCropStyle } from "../scrollStory/storyData";
import { clamp, computeScalingTokens, lerp, type ScalingTokens } from "../scrollStory/storyMath";

export interface ManifestoSectionProps {
  tokens?: ScalingTokens;
}

function SparkleStarSvg() {
  return (
    <svg
      className="manifesto-sparkle"
      viewBox="0 0 20 20"
      width="0.34em"
      height="0.34em"
      aria-hidden="true"
    >
      <path
        d="M10 0c.8 5.6 3.6 8.6 10 10-6.4 1.4-9.2 4.4-10 10-.8-5.6-3.6-8.6-10-10 6.4-1.4 9.2-4.4 10-10z"
        fill="#F4E3D3"
      />
    </svg>
  );
}

interface ManifestoWordProps {
  id: string;
  text: string;
  isGrey?: boolean;
  revealed: boolean;
}

function ManifestoWord({ id, text, isGrey = false, revealed }: ManifestoWordProps) {
  const chars = Array.from(text);
  return (
    <span
      data-manifesto-id={id}
      className={`manifesto-word${isGrey ? " is-grey is-muted" : ""}${revealed ? " is-revealed" : ""}`}
    >
      {chars.map((ch, idx) => (
        <span
          key={`${idx}-${ch}`}
          className="manifesto-char"
          style={{ transitionDelay: `${idx * 35}ms` }}
        >
          {ch}
        </span>
      ))}
    </span>
  );
}

const CLOSING_WORDS: readonly { id: string; text: string; isGrey?: boolean }[] = [
  { id: "w-de", text: "để" },
  { id: "w-moi", text: "mỗi" },
  { id: "w-bua", text: "bữa" },
  { id: "w-sang", text: "sáng," },
  { id: "w-trua", text: "trưa," },
  { id: "w-toi", text: "tối", isGrey: true },
  { id: "w-hay", text: "hay" },
  { id: "w-an", text: "ăn", isGrey: true },
  { id: "w-dem", text: "đêm", isGrey: true },
  { id: "w-deu", text: "đều", isGrey: true },
  { id: "w-nhanh", text: "nhanh," },
  { id: "w-vui", text: "vui," },
  { id: "w-va", text: "và", isGrey: true },
  { id: "w-dung-vi", text: "đúng vị." },
];

export function ManifestoSection({ tokens: externalTokens }: ManifestoSectionProps) {
  const tokens = externalTokens ?? computeScalingTokens(1440, 900);
  const sectionRef = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const [mp, setMp] = useState(0);
  const [trackWidth, setTrackWidth] = useState(0);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const updateScrollAndReveals = () => {
      const sectionEl = sectionRef.current;
      const trackEl = trackRef.current;
      if (!sectionEl) return;

      const rect = sectionEl.getBoundingClientRect();
      const scrollY = window.scrollY || 0;
      const manifestoTop = scrollY + rect.top;
      const sectionHeight = sectionEl.offsetHeight || tokens.H * 9.5;
      const totalScrollable = Math.max(1, sectionHeight - tokens.H);
      const nextMp = clamp((scrollY - manifestoTop) / totalScrollable, 0, 1);
      setMp(nextMp);

      if (trackEl && trackEl.scrollWidth > 0) {
        setTrackWidth(trackEl.scrollWidth);
      }

      // Reveal items once section is within 20% of viewport and item left edge passes W * 0.86 (0.92 mobile)
      const isJsdomZeroLayout = rect.width === 0 && rect.height === 0;
      const sectionWithinViewport = isJsdomZeroLayout || rect.top <= tokens.H * 0.8;
      if (!sectionWithinViewport || !trackEl) return;

      const thresholdX = tokens.W * (tokens.isMobile ? 0.92 : 0.86);
      const itemNodes = trackEl.querySelectorAll<HTMLElement>("[data-manifesto-id]");
      setRevealedIds((prev) => {
        let changed = false;
        const next = { ...prev };
        itemNodes.forEach((node) => {
          const id = node.dataset.manifestoId;
          if (!id || next[id]) return;
          const itemRect = node.getBoundingClientRect();
          if (isJsdomZeroLayout || itemRect.left <= thresholdX) {
            next[id] = true;
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    };

    updateScrollAndReveals();
    window.addEventListener("scroll", updateScrollAndReveals, { passive: true });
    window.addEventListener("resize", updateScrollAndReveals);
    return () => {
      window.removeEventListener("scroll", updateScrollAndReveals);
      window.removeEventListener("resize", updateScrollAndReveals);
    };
  }, [tokens.H, tokens.W, tokens.isMobile]);

  const xStart = tokens.W * (tokens.isMobile ? 0.08 : 0.06);
  const effectiveTrackWidth = Math.max(tokens.W * 2.4, trackWidth);
  const xEnd = -(effectiveTrackWidth - tokens.W * 0.9);
  const x = Number(lerp(xStart, xEnd, mp).toFixed(2));

  const isItemRevealed = (id: string): boolean => Boolean(revealedIds[id]);

  return (
    <section
      id="manifesto"
      ref={sectionRef}
      className="manifesto-section"
      data-testid="manifesto-section"
    >
      <div className="manifesto-stage">
        <div
          ref={trackRef}
          className="manifesto-track"
          data-testid="manifesto-track"
          style={{
            transform: `translate3d(${x}px, -50%, 0)`,
          }}
        >
          {/* 1. Intro Block */}
          <div
            data-manifesto-id="intro-block"
            className={`manifesto-intro${isItemRevealed("intro-block") ? " is-revealed" : ""}`}
          >
            <div className="manifesto-intro-row">
              <ManifestoWord
                id="intro-giai-cuu"
                text="Giải cứu"
                isGrey
                revealed={isItemRevealed("intro-giai-cuu") || isItemRevealed("intro-block")}
              />{" "}
              <ManifestoWord
                id="intro-cau-hoi"
                text="câu hỏi"
                revealed={isItemRevealed("intro-cau-hoi") || isItemRevealed("intro-block")}
              />
            </div>
            <div className="manifesto-intro-row">
              <ManifestoWord
                id="intro-hom-nay"
                text="hôm nay"
                revealed={isItemRevealed("intro-hom-nay") || isItemRevealed("intro-block")}
              />{" "}
              <ManifestoWord
                id="intro-an-gi"
                text="ăn gì."
                isGrey
                revealed={isItemRevealed("intro-an-gi") || isItemRevealed("intro-block")}
              />
            </div>

            <span
              className={`manifesto-sticker manifesto-intro-sticker${isItemRevealed("intro-block") ? " is-revealed" : ""}`}
              style={
                {
                  backgroundColor: "#EFCEBE",
                  top: "calc(var(--mfs, 56px) * -0.68)",
                  left: "0",
                  "--rest-rot": "-6deg",
                } as CSSProperties
              }
            >
              cần thơ food gacha
            </span>

            <span
              className={`manifesto-sticker manifesto-intro-sticker${isItemRevealed("intro-block") ? " is-revealed" : ""}`}
              style={
                {
                  backgroundColor: "#EBC9AE",
                  top: "calc(var(--mfs, 56px) * -0.78)",
                  left: "calc(var(--mfs, 56px) * 2.45)",
                  "--rest-rot": "-4deg",
                } as CSSProperties
              }
            >
              không trùng món 3 ngày
            </span>

            <span
              className={`manifesto-sticker manifesto-intro-sticker${isItemRevealed("intro-block") ? " is-revealed" : ""}`}
              style={
                {
                  backgroundColor: "#BAD9E6",
                  bottom: "calc(var(--mfs, 56px) * -0.72)",
                  left: "calc(var(--mfs, 56px) * 0.45)",
                  "--rest-rot": "4deg",
                } as CSSProperties
              }
            >
              ninh kiều · cái răng
            </span>
          </div>

          {/* 2. Conch shell 3D object */}
          <span
            data-manifesto-id="trinket-conch-1"
            data-testid="trinket-conch-1"
            className={`manifesto-trinket${isItemRevealed("trinket-conch-1") ? " is-revealed" : ""}`}
            style={
              {
                ...computeSpriteCropStyle(CROP_BOXES.conchShell, STORY_ASSETS.stickerSheet),
                width: "1.25em",
                height: "1.25em",
                "--rest-rot": "-12deg",
              } as CSSProperties
            }
            aria-hidden="true"
          />

          {/* 3. "Rút" */}
          <ManifestoWord
            id="w-rut"
            text="Rút"
            isGrey
            revealed={isItemRevealed("w-rut")}
          />

          {/* 4. Vertical sticker stack */}
          <div
            data-manifesto-id="sticker-stack"
            className={`manifesto-sticker-stack${isItemRevealed("sticker-stack") ? " is-revealed" : ""}`}
          >
            <span
              className={`manifesto-sticker-lg${isItemRevealed("sticker-stack") ? " is-revealed" : ""}`}
              style={
                {
                  backgroundColor: "#DDAD95",
                  "--rest-rot": "-8deg",
                } as CSSProperties
              }
            >
              <span>6 thẻ 3D</span>
              <span className="sticker-dot" aria-hidden="true" />
            </span>

            <span
              className={`manifesto-sticker${isItemRevealed("sticker-stack") ? " is-revealed" : ""}`}
              style={
                {
                  backgroundColor: "#B0AEC6",
                  "--rest-rot": "6deg",
                } as CSSProperties
              }
            >
              bóc giấy &amp; tia sáng
            </span>
          </div>

          {/* 5. "lật" "món ngon." */}
          <ManifestoWord
            id="w-lat"
            text="lật"
            isGrey
            revealed={isItemRevealed("w-lat")}
          />
          <ManifestoWord
            id="w-mon-ngon"
            text="món ngon."
            revealed={isItemRevealed("w-mon-ngon")}
          />

          {/* 6. Sparkle + Pearl 3D object */}
          <SparkleStarSvg />
          <span
            data-manifesto-id="trinket-pearl-1"
            data-testid="trinket-pearl-1"
            className={`manifesto-trinket${isItemRevealed("trinket-pearl-1") ? " is-revealed" : ""}`}
            style={
              {
                ...computeSpriteCropStyle(CROP_BOXES.pearl, STORY_ASSETS.stickerSheet),
                width: "0.8em",
                height: "0.8em",
                "--rest-rot": "0deg",
              } as CSSProperties
            }
            aria-hidden="true"
          />

          {/* 7. "Từ" "Google Maps" "–" "về" "kho" */}
          <ManifestoWord id="w-tu" text="Từ" revealed={isItemRevealed("w-tu")} />
          <ManifestoWord
            id="w-google-maps"
            text="Google Maps"
            revealed={isItemRevealed("w-google-maps")}
          />
          <ManifestoWord
            id="w-dash"
            text="–"
            isGrey
            revealed={isItemRevealed("w-dash")}
          />
          <ManifestoWord
            id="w-ve"
            text="về"
            isGrey
            revealed={isItemRevealed("w-ve")}
          />
          <ManifestoWord
            id="w-kho"
            text="kho"
            isGrey
            revealed={isItemRevealed("w-kho")}
          />

          {/* 8. Big label "mongodb", Conch 3D, Pearl, Sparkle, big label "giá tự nhập" */}
          <span
            data-manifesto-id="sticker-mongodb"
            className={`manifesto-sticker-lg${isItemRevealed("sticker-mongodb") ? " is-revealed" : ""}`}
            style={
              {
                backgroundColor: "#EFCEBE",
                "--rest-rot": "-8deg",
              } as CSSProperties
            }
          >
            mongodb
          </span>

          <span
            data-manifesto-id="trinket-conch-2"
            data-testid="trinket-conch-2"
            className={`manifesto-trinket${isItemRevealed("trinket-conch-2") ? " is-revealed" : ""}`}
            style={
              {
                ...computeSpriteCropStyle(CROP_BOXES.conchShell, STORY_ASSETS.stickerSheet),
                width: "1.05em",
                height: "1.05em",
                "--rest-rot": "10deg",
              } as CSSProperties
            }
            aria-hidden="true"
          />

          <span
            data-manifesto-id="trinket-pearl-2"
            data-testid="trinket-pearl-2"
            className={`manifesto-trinket${isItemRevealed("trinket-pearl-2") ? " is-revealed" : ""}`}
            style={
              {
                ...computeSpriteCropStyle(CROP_BOXES.pearl, STORY_ASSETS.stickerSheet),
                width: "0.5em",
                height: "0.5em",
                "--rest-rot": "0deg",
              } as CSSProperties
            }
            aria-hidden="true"
          />

          <SparkleStarSvg />

          <span
            data-manifesto-id="sticker-gia-tu-nhap"
            className={`manifesto-sticker-lg${isItemRevealed("sticker-gia-tu-nhap") ? " is-revealed" : ""}`}
            style={
              {
                backgroundColor: "#B0AEC6",
                "--rest-rot": "3deg",
              } as CSSProperties
            }
          >
            giá tự nhập
          </span>

          {/* 9. "kèm" "sổ", big label "note cá nhân", Glossy Gacha Capsule 3D object */}
          <ManifestoWord
            id="w-kem"
            text="kèm"
            isGrey
            revealed={isItemRevealed("w-kem")}
          />
          <ManifestoWord
            id="w-so"
            text="sổ"
            isGrey
            revealed={isItemRevealed("w-so")}
          />

          <span
            data-manifesto-id="sticker-note-ca-nhan"
            className={`manifesto-sticker-lg${isItemRevealed("sticker-note-ca-nhan") ? " is-revealed" : ""}`}
            style={
              {
                backgroundColor: "#BAD9E6",
                "--rest-rot": "-10deg",
              } as CSSProperties
            }
          >
            note cá nhân
          </span>

          <span
            data-manifesto-id="trinket-capsule"
            data-testid="trinket-capsule"
            className={`manifesto-trinket${isItemRevealed("trinket-capsule") ? " is-revealed" : ""}`}
            style={
              {
                ...computeSpriteCropStyle(CROP_BOXES.capsule, STORY_ASSETS.stickerSheet),
                width: "1.05em",
                height: "1.05em",
                "--rest-rot": "-8deg",
              } as CSSProperties
            }
            aria-hidden="true"
          />

          {/* 10. Closing copy + 30vw spacer */}
          {CLOSING_WORDS.map((word) => (
            <ManifestoWord
              key={word.id}
              id={word.id}
              text={word.text}
              isGrey={word.isGrey}
              revealed={isItemRevealed(word.id)}
            />
          ))}

          <span className="manifesto-spacer" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
