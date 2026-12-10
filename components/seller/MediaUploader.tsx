"use client";

import { useRef, useState, type ChangeEvent, type Dispatch, type SetStateAction } from "react";
import type { ProductMedia } from "@/lib/data";
import {
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_PHOTOS_PER_PRODUCT,
  MAX_VIDEO_BYTES,
  MAX_VIDEO_SECONDS,
  MAX_VIDEOS_PER_PRODUCT,
  VIDEO_TYPES,
} from "@/lib/media";

type UploadResponse = { url?: string; kind?: "image" | "video"; error?: string };

type Props = {
  media: ProductMedia[];
  setMedia: Dispatch<SetStateAction<ProductMedia[]>>;
  onBusyChange?: (busy: boolean) => void;
};

function readVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.style.display = "none";
    video.preload = "metadata";
    video.muted = true;

    video.onloadedmetadata = () => {
      const duration = video.duration;
      video.remove();
      URL.revokeObjectURL(url);
      resolve(duration);
    };
    video.onerror = () => {
      video.remove();
      URL.revokeObjectURL(url);
      reject(new Error("Video tidak dapat dibaca."));
    };
    video.src = url;
    document.body.appendChild(video);
  });
}

export default function MediaUploader({ media, setMedia, onBusyChange }: Props) {
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState("");

  const photos = media.map((item, index) => ({ item, index })).filter((x) => x.item.kind === "image");
  const videos = media.map((item, index) => ({ item, index })).filter((x) => x.item.kind === "video");

  function setBusy(value: boolean) {
    setUploading(value);
    onBusyChange?.(value);
  }

  async function uploadFile(file: File): Promise<{ url: string; kind: "image" | "video" }> {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const data = (await res.json()) as UploadResponse;
    if (!res.ok || !data.url || !data.kind) {
      throw new Error(data.error || "Gagal mengunggah berkas.");
    }
    return { url: data.url, kind: data.kind };
  }

  async function handlePhotos(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;

    const room = Math.max(MAX_PHOTOS_PER_PRODUCT - photos.length, 0);
    const queue = files.slice(0, room);
    const skipped = files.length - queue.length;
    const fileErrors: string[] = [];
    if (skipped > 0) {
      fileErrors.push(`${skipped} foto tidak diunggah karena batas ${MAX_PHOTOS_PER_PRODUCT} foto tercapai.`);
    }

    setErrors([]);
    setSuccess("");
    setBusy(true);
    let uploadedCount = 0;

    try {
      for (const [position, file] of queue.entries()) {
        setProgress(`Mengunggah ${position + 1}/${queue.length}...`);
        try {
          if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) {
            fileErrors.push(`${file.name}: format harus JPG, PNG, atau WebP.`);
            continue;
          }
          if (file.size === 0) {
            fileErrors.push(`${file.name}: file foto kosong.`);
            continue;
          }
          if (file.size > MAX_IMAGE_BYTES) {
            fileErrors.push(`${file.name}: ukuran foto maksimal 3 MB.`);
            continue;
          }
          const uploaded = await uploadFile(file);
          if (uploaded.kind !== "image") {
            fileErrors.push(`${file.name}: jenis berkas tidak sesuai.`);
            continue;
          }
          setMedia((prev) => [...prev, { kind: "image", url: uploaded.url }]);
          uploadedCount += 1;
        } catch (err) {
          fileErrors.push(`${file.name}: ${err instanceof Error ? err.message : "Gagal mengunggah foto."}`);
        }
      }
      if (uploadedCount > 0) setSuccess(`${uploadedCount} foto berhasil diunggah.`);
    } finally {
      setErrors(fileErrors);
      setProgress("");
      setBusy(false);
      e.target.value = "";
    }
  }

  async function handleVideo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrors([]);
    setSuccess("");
    setBusy(true);

    try {
      if (videos.length >= MAX_VIDEOS_PER_PRODUCT) {
        throw new Error(`Video maksimal ${MAX_VIDEOS_PER_PRODUCT} per produk. Hapus video lama terlebih dahulu.`);
      }
      if (!(VIDEO_TYPES as readonly string[]).includes(file.type)) {
        throw new Error("Format video harus MP4 atau WebM.");
      }
      if (file.size === 0) {
        throw new Error("File video kosong.");
      }
      if (file.size > MAX_VIDEO_BYTES) {
        throw new Error("Ukuran video maksimal 20 MB.");
      }

      setProgress("Memeriksa durasi video...");
      const duration = await readVideoDuration(file);
      if (!Number.isFinite(duration) || duration <= 0) {
        throw new Error("Durasi video tidak dapat dibaca.");
      }
      if (duration > MAX_VIDEO_SECONDS) {
        throw new Error(`Durasi video maksimal ${MAX_VIDEO_SECONDS} detik.`);
      }

      setProgress("Mengunggah 1/1...");
      const uploaded = await uploadFile(file);
      if (uploaded.kind !== "video") {
        throw new Error("Jenis berkas tidak sesuai.");
      }
      setMedia((prev) => [...prev.filter((item) => item.kind !== "video"), { kind: "video", url: uploaded.url }]);
      setSuccess("Video berhasil diunggah.");
    } catch (err) {
      setErrors([err instanceof Error ? err.message : "Gagal mengunggah video."]);
    } finally {
      setProgress("");
      setBusy(false);
      e.target.value = "";
    }
  }

  function movePhoto(index: number, delta: number) {
    setMedia((prev) => {
      const photoIndexes = prev
        .map((item, position) => (item.kind === "image" ? position : -1))
        .filter((position) => position >= 0);
      const current = photoIndexes.indexOf(index);
      const target = photoIndexes[current + delta];
      if (current < 0 || target === undefined) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function makeCover(index: number) {
    setMedia((prev) => {
      if (index <= 0 || prev[index]?.kind !== "image") return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.unshift(item);
      return next;
    });
  }

  function removeItem(index: number) {
    const item = media[index];
    if (!item) return;
    const label = item.kind === "image" ? "foto" : "video";
    if (!window.confirm(`Hapus ${label} ini dari daftar media produk?`)) return;
    setMedia((prev) => prev.filter((_, position) => position !== index));
    setErrors([]);
    setSuccess(`${label.charAt(0).toUpperCase() + label.slice(1)} dihapus dari daftar media.`);
  }

  return (
    <div className="mt-2 rounded-xl border border-dashed border-line bg-void/70 p-4">
      <input
        ref={photoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        onChange={(event) => void handlePhotos(event)}
        className="hidden"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/webm"
        onChange={(event) => void handleVideo(event)}
        className="hidden"
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={uploading || photos.length >= MAX_PHOTOS_PER_PRODUCT}
          onClick={() => photoInputRef.current?.click()}
          className="chamfer-sm btn-volt-glow inline-flex items-center gap-2 bg-volt px-4 py-2.5 text-sm font-semibold text-void disabled:opacity-50"
        >
          <span>📷</span>
          <span>Tambah Foto</span>
        </button>
        <button
          type="button"
          disabled={uploading || videos.length >= MAX_VIDEOS_PER_PRODUCT}
          onClick={() => videoInputRef.current?.click()}
          className="chamfer-sm btn-glow inline-flex items-center gap-2 bg-hot px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          <span>🎬</span>
          <span>Tambah Video</span>
        </button>
        <span className="text-xs text-mute">
          {photos.length}/{MAX_PHOTOS_PER_PRODUCT} foto • {videos.length}/{MAX_VIDEOS_PER_PRODUCT} video
        </span>
      </div>

      {progress && <p className="mt-3 text-sm font-semibold text-volt">{progress}</p>}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map(({ item, index }, photoPosition) => (
          <div
            key={`photo-${item.id ?? item.url}`}
            className={`rounded-lg border bg-panel p-2 ${photoPosition === 0 ? "border-volt" : "border-line"}`}
          >
            <img
              src={item.url}
              alt={`Foto produk ${photoPosition + 1}`}
              className="h-24 w-full rounded-md object-cover"
            />
            <p className="mt-2 text-center text-xs font-semibold text-mute">
              {photoPosition === 0 ? "Sampul" : `Foto ${photoPosition + 1}`}
            </p>
            <div className="mt-2 flex flex-wrap justify-center gap-1">
              <button
                type="button"
                disabled={uploading || photoPosition === 0}
                onClick={() => movePhoto(index, -1)}
                aria-label={`Geser foto ${photoPosition + 1} ke kiri`}
                className="rounded border border-line px-2 py-1 text-xs hover:border-volt disabled:opacity-40"
              >
                ◀
              </button>
              <button
                type="button"
                disabled={uploading || photoPosition === photos.length - 1}
                onClick={() => movePhoto(index, 1)}
                aria-label={`Geser foto ${photoPosition + 1} ke kanan`}
                className="rounded border border-line px-2 py-1 text-xs hover:border-volt disabled:opacity-40"
              >
                ▶
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => removeItem(index)}
                className="rounded border border-red-500/40 bg-red-500/10 px-2 py-1 text-xs text-red-400 hover:bg-red-500/20 disabled:opacity-40"
              >
                Hapus
              </button>
            </div>
            {photoPosition > 0 && (
              <button
                type="button"
                disabled={uploading}
                onClick={() => makeCover(index)}
                className="mt-2 w-full rounded border border-gold/40 bg-gold/10 px-2 py-1 text-xs font-semibold text-gold hover:bg-gold/20 disabled:opacity-40"
              >
                Jadikan sampul
              </button>
            )}
          </div>
        ))}

        {photos.length === 0 && (
          <div className="col-span-full grid h-28 place-items-center rounded-lg border border-line bg-panel text-xs text-mute">
            Belum ada foto. Tambahkan minimal 1 foto untuk produk baru.
          </div>
        )}
      </div>

      {videos.length > 0 && (
        <div className="mt-4 border-t border-line pt-4">
          <p className="text-sm font-semibold text-ink">Video Produk</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map(({ item, index }) => (
              <div key={`video-${item.id ?? item.url}`} className="rounded-lg border border-line bg-panel p-2">
                <video src={item.url} controls muted className="h-32 w-full rounded-md bg-void" />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => removeItem(index)}
                  className="mt-2 w-full rounded border border-red-500/40 bg-red-500/10 px-2 py-1 text-xs font-semibold text-red-400 hover:bg-red-500/20 disabled:opacity-40"
                >
                  Hapus Video
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="mt-4 text-xs text-mute">
        Foto JPG/PNG/WebP maks 3 MB (maks 8). Video MP4/WebM maks 20 MB dan 30 detik (maks 1).
      </p>
      {success && (
        <p role="status" className="mt-2 text-xs font-medium text-emerald-300">
          {success}
        </p>
      )}
      {errors.map((message) => (
        <p key={message} role="alert" className="mt-2 text-xs font-medium text-hot">
          {message}
        </p>
      ))}
    </div>
  );
}
