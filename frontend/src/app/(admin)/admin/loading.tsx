export default function AdminLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat halaman admin">
      <div className="border-b border-border pb-5 space-y-2">
        <div className="h-8 w-56 rounded-lg bg-muted animate-pulse" />
        <div className="h-4 w-72 rounded-md bg-muted/70 animate-pulse" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border bg-card p-5 space-y-3"
          >
            <div className="h-3.5 w-24 rounded bg-muted animate-pulse" />
            <div className="h-7 w-20 rounded bg-muted animate-pulse" />
            <div className="h-3 w-32 rounded bg-muted/70 animate-pulse" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-3">
        <div className="h-9 w-full max-w-sm rounded-lg bg-muted animate-pulse" />
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 w-full rounded-lg bg-muted/60 animate-pulse" />
          ))}
        </div>
      </div>
    </div>
  );
}
