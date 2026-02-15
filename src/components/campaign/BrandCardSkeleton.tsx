import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const BrandCardSkeleton = () => {
  return (
    <Card className="p-3 sm:p-6">
      {/* Mobile layout */}
      <div className="sm:hidden">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="flex-1 min-w-0 space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-8 w-28 rounded-md" />
        </div>
        <Skeleton className="h-8 w-full mt-2" />
      </div>

      {/* Desktop layout */}
      <div className="hidden sm:flex sm:items-center gap-4">
        <Skeleton className="h-12 w-12 rounded-full" />
        
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-4 w-48" />
        </div>

        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-36 rounded-md" />
          <Skeleton className="h-10 w-28 rounded-md" />
        </div>
      </div>
    </Card>
  );
};

export default BrandCardSkeleton;
