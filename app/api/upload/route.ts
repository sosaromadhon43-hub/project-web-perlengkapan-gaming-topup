import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import {
  detectImageMime,
  IMAGE_TYPES,
  MAX_AVATAR_BYTES,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  VIDEO_TYPES,
} from "@/lib/media";
import { requireRole } from "@/lib/server-auth";

function detectVideoType(buffer: Buffer): string | null {
  if (buffer.length >= 8 && buffer.toString("ascii", 4, 8) === "ftyp") {
    return "video/mp4";
  }
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0xa3
  ) {
    return "video/webm";
  }
  return null;
}

export async function POST(req: Request) {
  try {
    const guard = await requireRole("buyer", "seller", "admin");
    if (guard.error) return guard.error;

    const isBuyer = guard.user.role === "buyer";
    const formData = await req.formData();

    if (isBuyer && formData.get("purpose") !== "avatar") {
      return NextResponse.json(
        { error: "Pembeli hanya dapat mengunggah foto profil." },
        { status: 403 }
      );
    }

    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "File tidak ditemukan." }, { status: 400 });
    }

    const isImage = (IMAGE_TYPES as readonly string[]).includes(file.type);
    const isVideo = (VIDEO_TYPES as readonly string[]).includes(file.type);
    if (isBuyer && isVideo) {
      return NextResponse.json(
        { error: "Pembeli hanya dapat mengunggah foto profil." },
        { status: 403 }
      );
    }
    if (!isImage && !isVideo) {
      return NextResponse.json(
        {
          error: isBuyer
            ? "Format harus JPG, PNG, atau WebP."
            : "Format harus JPG, PNG, WebP, MP4, atau WebM.",
        },
        { status: 400 }
      );
    }
    if (file.size === 0) {
      return NextResponse.json(
        { error: isImage ? "File foto kosong." : "File video kosong." },
        { status: 400 }
      );
    }

    const maxBytes = isBuyer ? MAX_AVATAR_BYTES : isImage ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
    if (file.size > maxBytes) {
      return NextResponse.json(
        {
          error: isBuyer
            ? "Ukuran foto profil maksimal 2 MB."
            : isImage
            ? "Ukuran foto maksimal 3 MB."
            : "Ukuran video maksimal 20 MB.",
        },
        { status: 400 }
      );
    }

    // Server hanya membatasi ukuran dan format video; durasi maksimal 30 detik
    // tidak dapat diverifikasi tanpa alat seperti ffprobe, jadi dicek di klien.
    const buffer = Buffer.from(await file.arrayBuffer());
    const detectedType = isImage ? detectImageMime(buffer) : detectVideoType(buffer);
    if (!detectedType) {
      if (isBuyer && detectVideoType(buffer)) {
        return NextResponse.json(
          { error: "Pembeli hanya dapat mengunggah foto profil." },
          { status: 403 }
        );
      }
      return NextResponse.json(
        {
          error: isImage
            ? "Isi file bukan gambar JPG, PNG, atau WebP yang valid."
            : "Isi file bukan video MP4 atau WebM yang valid.",
        },
        { status: 400 }
      );
    }
    if (detectedType !== file.type) {
      return NextResponse.json(
        { error: "Jenis file tidak sesuai dengan isi berkas." },
        { status: 400 }
      );
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || !uploadPreset) {
      return NextResponse.json(
        { error: "Konfigurasi Cloudinary belum lengkap." },
        { status: 500 }
      );
    }

    const ext =
      detectedType === "image/png"
        ? "png"
        : detectedType === "image/webp"
        ? "webp"
        : detectedType === "image/jpeg"
        ? "jpg"
        : detectedType === "video/webm"
        ? "webm"
        : "mp4";

    const filename = `${isBuyer ? "avatar" : "prod"}-${randomUUID()}.${ext}`;
    const resourceType = isImage ? "image" : "video";

    const form = new FormData();
    const blob = new Blob([new Uint8Array(buffer)], { type: detectedType });
    form.append("file", blob, filename);
    form.append("upload_preset", uploadPreset);

    const uploadRes = await fetch(
     `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
      {
        method: "POST",
        body: form,
      }
    );

    const uploadData = await uploadRes.json();

    if (!uploadRes.ok || !uploadData.secure_url) {
      console.error("Cloudinary upload error:", uploadData);
      return NextResponse.json(
        { error: "Gagal mengunggah berkas ke Cloudinary." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      url: uploadData.secure_url,
      kind: isImage ? "image" : "video",
    });
  } catch (err) {
    console.error("POST /api/upload error:", err);
    return NextResponse.json({ error: "Gagal mengunggah berkas." }, { status: 500 });
  }
}