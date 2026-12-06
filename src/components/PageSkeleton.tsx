/** Placeholder shown while the browser loads stock data (server render + first paint). */
export function PageSkeleton({ variant = "dashboard" }: { variant?: "dashboard" | "list" | "narrow" }) {
  const block = "animate-skeleton rounded-xl border border-line bg-surface";
  if (variant === "narrow") {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-4" aria-busy="true" aria-label="Loading">
        <div className={`${block} h-40`} />
        <div className={`${block} h-56`} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`${block} ${variant === "list" ? "h-14" : "h-[116px]"}`} />
        ))}
      </div>
      {variant === "list" ? (
        <div className={`${block} h-[640px]`} />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className={`${block} h-[520px]`} />
          <div className={`${block} h-[520px] xl:col-span-2`} />
        </div>
      )}
    </div>
  );
}
