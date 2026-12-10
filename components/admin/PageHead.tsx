export default function PageHead({
  title,
  desc,
  children,
}: {
  title: string;
  desc?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="no-print flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-hot">ADMIN PANEL</p>
        <h2 className="mt-2 font-display text-3xl font-bold sm:text-4xl">{title}</h2>
        {desc && <p className="mt-2 text-sm text-mute">{desc}</p>}
      </div>
      {children}
    </header>
  );
}
