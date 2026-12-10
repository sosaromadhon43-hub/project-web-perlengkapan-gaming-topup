import Link from "next/link";

export default function BackButton({ href, label = "Kembali" }: { href: string; label?: string }) {
  return (
    <Link href={href} className="no-print group mb-6 inline-flex items-center gap-2 text-sm font-medium text-mute hover:text-volt">
      <span aria-hidden="true" className="transition-transform group-hover:-translate-x-1">←</span>
      {label}
    </Link>
  );
}
