import Skeleton from "react-loading-skeleton";

export function JobsSkeletons() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="rounded-xl border border-border bg-card/40 p-5 space-y-4">
          <div className="flex justify-between items-start gap-4">
            <div className="space-y-1.5 flex-1">
              <Skeleton height={20} width="75%" />
              <Skeleton height={14} width="50%" />
            </div>
            <Skeleton height={22} width={50} className="rounded-full" />
          </div>
          <Skeleton count={2} height={12} />
          <div className="flex items-center justify-between pt-2 border-t border-border">
            <Skeleton height={16} width={80} />
            <Skeleton height={28} width={70} className="rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}
