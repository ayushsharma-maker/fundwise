export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton h-4 w-40" />
      <div className="skeleton mt-4 h-12 w-80 max-w-full" />
      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <div className="skeleton h-72 lg:col-span-2" style={{ borderRadius: "1.75rem" }} />
        <div className="skeleton h-72" style={{ borderRadius: "1.75rem" }} />
        <div className="skeleton h-40" style={{ borderRadius: "1.75rem" }} />
        <div className="skeleton h-40" style={{ borderRadius: "1.75rem" }} />
        <div className="skeleton h-40" style={{ borderRadius: "1.75rem" }} />
      </div>
      <p className="mt-6 text-sm text-muted">Loading live fund data…</p>
    </div>
  );
}
