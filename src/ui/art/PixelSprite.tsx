/**
 * Crisp pixel-art renderer. A sprite is an ASCII grid + a palette; each non-empty cell becomes one
 * 1×1 SVG rect, scaled with `shape-rendering: crispEdges` so it stays sharp at any size. This keeps
 * placeholder art hand-editable and trivially swappable — drop a real PNG at the asset key later.
 *
 * The `P`/`p` palette chars are the "primary"/"primary-dark" team colour, overridable per use so the
 * same sprite reads as a friendly crew (teal) or an enemy (red).
 */
import { useMemo, type ReactElement } from 'react';

export interface PixelArt {
  w: number;
  h: number;
  grid: string[];
  palette: Record<string, string>;
}

function shade(hex: string, amount: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((n >> 16) & 0xff) * (1 + amount));
  const g = clamp(((n >> 8) & 0xff) * (1 + amount));
  const b = clamp((n & 0xff) * (1 + amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export function PixelSprite({
  art,
  primary,
  size = 44,
  className,
  title,
}: {
  art: PixelArt;
  primary?: string;
  size?: number;
  className?: string;
  title?: string;
}) {
  const rects = useMemo(() => {
    const out: ReactElement[] = [];
    for (let y = 0; y < art.grid.length; y++) {
      const row = art.grid[y] ?? '';
      for (let x = 0; x < row.length; x++) {
        const ch = row[x] ?? '.';
        if (ch === '.' || ch === ' ') continue;
        let color: string | undefined;
        if (ch === 'P') color = primary ?? art.palette.P;
        else if (ch === 'p') color = primary ? shade(primary, -0.35) : art.palette.p;
        else color = art.palette[ch];
        if (!color) continue;
        out.push(<rect key={y * 1000 + x} x={x} y={y} width="1" height="1" fill={color} />);
      }
    }
    return out;
  }, [art, primary]);

  return (
    <svg
      className={className}
      viewBox={`0 0 ${art.w} ${art.h}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      preserveAspectRatio="xMidYMid meet"
      style={{ imageRendering: 'pixelated' }}
      role={title ? 'img' : 'presentation'}
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}
      {rects}
    </svg>
  );
}
