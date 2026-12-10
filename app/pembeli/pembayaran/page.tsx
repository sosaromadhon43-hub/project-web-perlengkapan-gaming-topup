import { Suspense } from "react";
import PembayaranView from "@/components/pembeli/PembayaranView";

export default function PembayaranPage() {
  return (
    <Suspense fallback={<p className="px-5 py-20 text-center text-mute">Memuat pembayaran...</p>}>
      <PembayaranView />
    </Suspense>
  );
}
