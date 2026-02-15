import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const CampaignCardSkeleton = () => {
  return (
    <Card className="p-4 sm:p-6 bg-white rounded-2xl border border-gray-100 shadow-sm">
      {/* Header: Badge + Icon */}
      <div className="flex items-center justify-between mb-3 sm:mb-4">
        <Skeleton className="h-5 w-16 rounded-full" />
        <Skeleton className="h-4 w-4 sm:h-5 sm:w-5 rounded" />
      </div>

      {/* Title + Category */}
      <Skeleton className="h-6 w-3/4 mb-1 sm:mb-2" />
      <Skeleton className="h-4 w-1/2 mb-3 sm:mb-4" />

      {/* Stats Grid (3 columns) */}
      <div className="grid grid-cols-3 gap-1 sm:gap-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col items-center p-1.5 sm:p-2 bg-gray-50 rounded-lg">
            <Skeleton className="h-3 w-3 sm:h-4 sm:w-4 rounded mb-0.5 sm:mb-1" />
            <Skeleton className="h-4 w-6 mb-0.5" />
            <Skeleton className="h-3 w-12" />
          </div>
        ))}
      </div>
    </Card>
  );
};

export default CampaignCardSkeleton;
