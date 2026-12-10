"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ProductMedia } from "@/lib/data";

type Props = {
  name: string;
  tint: string;
  image?: string;
  media?: ProductMedia[];
  categoryLabel?: string;
  tag?: string;
};

export default function ProductGallery({ name, tint, image, media, categoryLabel, tag }: Props) {
  const items = media?.length ? media : image ? [{ kind: "image" as const, url: image }] : [];
  const [active, setActive] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cover = image ?? items.find((item) => item.kind === "image")?.url;
  const photoTotal = items.filter((item) => item.kind === "image").length;

  const pauseVideo = useCallback(() => {
    videoRef.current?.pause();
  }, []);

  const move = useCallback(
    (delta: number) => {
      if (items.length === 0) return;
      pauseVideo();
      setActive((current) => (current + delta + items.length) % items.length);
    },
    [items.length, pauseVideo]
  );

  useEffect(() => {
    setActive(0);
  }, [name, image, media?.length]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (e.key === "ArrowLeft") move(-1);
      if (e.key === "ArrowRight") move(1);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [move]);

  useEffect(() => {
    const video = videoRef.current;
    return () => video?.pause();
  }, [active]);

  if (items.length === 0) {
    return (
      <div
        className={`chamfer grid min-h-[320px] place-items-center bg-gradient-to-br ${tint} p-6 sm:min-h-[420px]`}
      >
        <p className="font-display text-sm font-semibold text-white/80">
          Belum ada foto atau video produk.
        </p>
      </div>
    );
  }

  const current = items[active] ?? items[0];
  const photoPosition = items.slice(0, active + 1).filter((item) => item.kind === "image").length;
  const activeAlt =
    current.kind === "image"
      ? `${name} - foto ${photoPosition} dari ${photoTotal}`
      : `${name} - video`;

  return (
    <div>
      <div
        className={`chamfer relative h-[320px] overflow-hidden bg-gradient-to-br ${tint} sm:h-[420px]`}
      >
        {current.kind === "image" ? (
          <img src={current.url} alt={activeAlt} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 grid place-items-center p-3">
            <video
              key={current.url}
              ref={videoRef}
              src={current.url}
              controls
              playsInline
              preload="metadata"
              poster={cover}
              className="max-h-full w-full object-contain"
            />
          </div>
        )}
        {current.kind === "image" && <div className="absolute inset-0 bg-black/25" />}

        <span className="absolute right-3 top-3 rounded bg-void/70 px-2 py-1 text-xs font-semibold text-white">
          {active + 1} / {items.length}
        </span>

        {items.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => move(-1)}
              aria-label="Media sebelumnya"
              className="absolute left-3 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/40 bg-void/70 text-xl text-white hover:bg-void"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => move(1)}
              aria-label="Media berikutnya"
              className="absolute right-3 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/40 bg-void/70 text-xl text-white hover:bg-void"
            >
              ›
            </button>
          </>
        )}

        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-3 p-6">
          {categoryLabel && (
            <span className="font-display text-sm font-semibold text-white/90">{categoryLabel}</span>
          )}
          {tag && <span className="bg-gold px-2 py-1 text-xs font-bold text-void">{tag}</span>}
        </div>
      </div>

      {items.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-2">
          {items.map((item, index) => {
            const number = items.slice(0, index + 1).filter((x) => x.kind === "image").length;
            const alt =
              item.kind === "image"
                ? `${name} - foto ${number} dari ${photoTotal}`
                : `${name} - video`;
            return (
              <button
                key={`${item.kind}-${item.id ?? item.url}`}
                type="button"
                onClick={() => {
                  pauseVideo();
                  setActive(index);
                }}
                aria-label={`Lihat ${alt}`}
                className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-md border-2 ${
                  active === index ? "border-volt" : "border-line opacity-70 hover:opacity-100"
                }`}
              >
                {item.kind === "image" ? (
                  <img src={item.url} alt={alt} className="h-full w-full object-cover" />
                ) : (
                  <>
                    <video
                      src={item.url}
                      poster={cover}
                      muted
                      preload="metadata"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute inset-0 grid place-items-center bg-black/30 text-xl text-white">
                      ▶
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
