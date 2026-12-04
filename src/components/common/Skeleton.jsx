export default function Skeleton({ className = "" }) {
  return <div className={`animate-pulse rounded-2xl bg-sand ${className}`} />;
}

export function ProductCardSkeleton() {
  return (
    <div>
      <Skeleton className="aspect-[4/5] w-full" />
      <Skeleton className="mt-3 h-3 w-16" />
      <Skeleton className="mt-2 h-5 w-3/4" />
      <Skeleton className="mt-2 h-4 w-20" />
    </div>
  );
}
