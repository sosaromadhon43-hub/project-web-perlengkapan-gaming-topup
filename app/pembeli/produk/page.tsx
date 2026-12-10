import { Suspense } from "react";
import ProdukList from "@/components/pembeli/ProdukList";

export default function ProdukPage() {
  return (
    <Suspense fallback={<p className="px-5 py-20 text-center text-mute">Memuat katalog...</p>}>
      <ProdukList />
    </Suspense>
  );
}
