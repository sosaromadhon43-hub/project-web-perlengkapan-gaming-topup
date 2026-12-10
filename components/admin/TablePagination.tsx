export default function TablePagination({
  page,
  pageCount,
  total,
  onChange,
}: {
  page: number;
  pageCount: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const first = total === 0 ? 0 : (page - 1) * 10 + 1;
  const last = Math.min(page * 10, total);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-mute">
      <p role="status">
        Menampilkan {first}–{last} dari {total} data
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="rounded-lg border border-line bg-panel px-3 py-1.5 font-semibold hover:border-volt disabled:opacity-40"
        >
          Sebelumnya
        </button>
        <span className="font-semibold text-ink">
          Halaman {page} / {pageCount}
        </span>
        <button
          type="button"
          disabled={page >= pageCount}
          onClick={() => onChange(page + 1)}
          className="rounded-lg border border-line bg-panel px-3 py-1.5 font-semibold hover:border-volt disabled:opacity-40"
        >
          Berikutnya
        </button>
      </div>
    </div>
  );
}
