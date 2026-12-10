"use client";
import { methods, type PaymentMethod } from "@/lib/orders";

export default function PaymentMethodPicker({
  value,
  onChange,
}: {
  value: PaymentMethod;
  onChange: (m: PaymentMethod) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-mute">Metode pembayaran non-tunai (Midtrans Sandbox)</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {methods.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onChange(m.id)}
            aria-pressed={m.id === value}
            className={`border px-2 py-3 text-center ${
              m.id === value ? "border-volt bg-volt/10" : "border-line hover:border-mute"
            }`}
          >
            <span className="block text-sm font-semibold">{m.label}</span>
            <span className="text-[11px] text-mute">{m.note}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-mute">
        Diproses melalui Midtrans Snap Sandbox (non-tunai, tanpa uang sungguhan).
      </p>
    </fieldset>
  );
}
