export default function AdminLoading() {
  return (
    <output
      aria-live="polite"
      className="block min-h-screen bg-background px-6 py-10"
    >
      <div className="mx-auto max-w-5xl">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-muted" />
        <p className="mt-4 text-sm text-muted-foreground">
          Loading Platform Operations…
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {["a", "b", "c", "d"].map((key) => (
            <div
              className="h-24 animate-pulse rounded-xl border border-border bg-muted/60"
              key={key}
            />
          ))}
        </div>
      </div>
    </output>
  );
}
