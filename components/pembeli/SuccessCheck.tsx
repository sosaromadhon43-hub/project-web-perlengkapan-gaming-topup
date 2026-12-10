export default function SuccessCheck({ size = 72 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 52 52" className="animate-pop-in mx-auto" role="img" aria-label="Berhasil">
      <circle cx="26" cy="26" r="24" fill="none" stroke="var(--color-volt)" strokeWidth="3" />
      <path d="M15 27l8 8 14-16" fill="none" stroke="var(--color-volt)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="draw-check" />
    </svg>
  );
}
