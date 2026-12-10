"use client";
import { useMemo } from "react";

/** QR palsu yang konsisten per invoice. Hanya tampilan, tidak bisa dipindai. */
export default function FakeQr({ seed, size = 200 }: { seed: string; size?: number }) {
  const n = 25;
  const cells = useMemo(() => {
    let h = 2166136261;
    for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    h = h || 1;
    const rnd = () => {
      h ^= h << 13; h >>>= 0;
      h ^= h >>> 17;
      h ^= h << 5; h >>>= 0;
      return h / 4294967296;
    };
    const corners = [[0, 0], [n - 7, 0], [0, n - 7]];
    const out: [number, number][] = [];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        let black: boolean | null = null;
        for (const [ox, oy] of corners) {
          const dx = x - ox, dy = y - oy;
          if (dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6) black = Math.max(Math.abs(dx - 3), Math.abs(dy - 3)) !== 2;
          else if (dx >= -1 && dx <= 7 && dy >= -1 && dy <= 7) black = false; // zona kosong di sekitar pola sudut
        }
        if (black === null) black = rnd() > 0.5;
        if (black) out.push([x, y]);
      }
    }
    return out;
  }, [seed]);

  return (
    <svg role="img" aria-label="QRIS dummy" width={size} height={size} viewBox={`-2 -2 ${n + 4} ${n + 4}`} className="bg-white">
      {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#0e0a24" />)}
    </svg>
  );
}
