export function NotConfigured() {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-card p-8">
      <p className="display text-3xl font-bold">Almost there</p>
      <p className="mt-2 max-w-xl text-sm text-muted">
        The server isn&apos;t connected to its database yet. Set <code className="rounded bg-paper px-1">SUPABASE_URL</code> and{" "}
        <code className="rounded bg-paper px-1">SUPABASE_SERVICE_ROLE_KEY</code> (see <code>.env.example</code>), then reload.
      </p>
    </div>
  );
}
