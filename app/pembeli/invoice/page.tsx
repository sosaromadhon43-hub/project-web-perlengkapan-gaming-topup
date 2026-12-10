import { Suspense } from "react";
import InvoiceView from "@/components/pembeli/InvoiceView";

export default function InvoicePage() {
  return (
    <Suspense fallback={<p className="px-5 py-20 text-center text-mute">Memuat invoice...</p>}>
      <InvoiceView />
    </Suspense>
  );
}
