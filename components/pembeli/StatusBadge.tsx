import { statusLabel, type OrderStatus } from "@/lib/orders";

const style: Record<OrderStatus, string> = {
  pending: "bg-gold/15 text-gold",
  paid: "bg-volt/15 text-volt",
  failed: "bg-hot/15 text-hot",
  expired: "bg-line text-mute",
};

export default function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`inline-block px-2.5 py-1 text-xs font-semibold ${style[status]}`}>{statusLabel[status]}</span>;
}
