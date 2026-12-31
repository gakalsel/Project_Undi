export default function AdminLoading() {
  return (
    <div className="space-y-6" role="status" aria-live="polite" aria-label="Memuat halaman">
      <div className="flex items-center gap-3 text-sm text-zinc-400">
        <span
          aria-hidden="true"
          className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-zinc-700 border-t-amber-400"
        />
        Memuat...
      </div>
      <div className="space-y-3">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-zinc-800" />
        <div className="h-4 w-40 animate-pulse rounded bg-zinc-800/70" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="h-24 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900" />
        <div className="h-24 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900" />
        <div className="h-24 animate-pulse rounded-xl border border-zinc-800 bg-zinc-900" />
      </div>
      <div className="h-48 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900" />
    </div>
  )
}
