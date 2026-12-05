import type { CSSProperties } from "react";
import { PIXEL_ICON_PALETTE, type PixelIconSpec } from "../scrollStory/storyData";

export interface PixelIconProps {
  icon: PixelIconSpec;
  className?: string;
  style?: CSSProperties;
}

export function PixelIcon({ icon, className, style }: PixelIconProps) {
  return (
    <svg
      viewBox="0 0 9 9"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
      style={style}
    >
      {icon.rows.map((row, r) =>
        Array.from(row).map((ch, c) => {
          if (ch === "." || !(ch in PIXEL_ICON_PALETTE)) {
            return null;
          }
          const fill = PIXEL_ICON_PALETTE[ch as keyof typeof PIXEL_ICON_PALETTE];
          return (
            <rect
              key={`${r}-${c}`}
              x={c}
              y={r}
              width={1.02}
              height={1.02}
              fill={fill}
            />
          );
        }),
      )}
    </svg>
  );
}
