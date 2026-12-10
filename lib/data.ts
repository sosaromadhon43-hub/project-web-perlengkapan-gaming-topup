export type ProductMedia = { id?: number; kind: "image" | "video"; url: string };

export type Product = {
  id: number;
  slug: string;
  cat: string;
  name: string;
  price: number;
  desc: string;
  tag: string;
  tint: string;
  sellerEmail?: string;
  image?: string;
  media?: ProductMedia[];
  stock?: number;
  hidden?: boolean;
};

export const categories = [
  { slug: "keyboard", label: "Keyboard", tint: "from-fuchsia-600/50 to-indigo-950" },
  { slug: "mouse", label: "Mouse", tint: "from-cyan-500/50 to-slate-950" },
  { slug: "headset", label: "Headset", tint: "from-amber-500/50 to-stone-950" },
  { slug: "monitor", label: "Monitor", tint: "from-emerald-500/50 to-teal-950" },
  { slug: "kursi", label: "Kursi & Meja", tint: "from-rose-500/50 to-zinc-950" },
  { slug: "aksesoris", label: "Aksesoris", tint: "from-violet-500/50 to-purple-950" },
];

export function tintFor(slug: string) {
  return categories.find((c) => c.slug === slug)?.tint ?? "from-indigo-500/50 to-slate-950";
}

export function countProductMedia(product: Product) {
  return {
    photos: product.media?.filter((item) => item.kind === "image").length ?? 0,
    videos: product.media?.filter((item) => item.kind === "video").length ?? 0,
  };
}

export const games = [
  {
    id: "mlbb",
    name: "Mobile Legends",
    currency: "Diamonds",
    idHint: "User ID (5-12 digit) dan Zone ID (3-5 digit), contoh: 12345678 1234",
    tint: "from-blue-600/60 to-indigo-950",
  },
  {
    id: "ff",
    name: "Free Fire",
    currency: "Diamonds",
    idHint: "Player ID (6-14 digit), contoh: 987654321",
    tint: "from-amber-600/60 to-orange-950",
  },
  {
    id: "valorant",
    name: "Valorant",
    currency: "VP",
    idHint: "Riot ID dengan format Nama#Tag, contoh: Player#ID1",
    tint: "from-rose-600/60 to-red-950",
  },
  {
    id: "genshin",
    name: "Genshin Impact",
    currency: "Genesis Crystals",
    idHint: "UID (9 digit), contoh: 800123456",
    tint: "from-cyan-600/60 to-sky-950",
  },
];

export function rupiah(n: number) {
  return `Rp${Math.round(n).toLocaleString("id-ID")}`;
}
