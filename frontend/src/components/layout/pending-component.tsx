import Skeleton from "react-loading-skeleton";

export function PendingComponent() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="rounded-xl border border-border bg-card/40 p-4">
            <Skeleton height={12} width="60%" />
            <Skeleton height={28} width={40} className="mt-3" />
          </div>
        ))}
      </div>
      <Skeleton height={180} className="rounded-xl" />
    </div>
  );
}
