export default function ShopSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 animate-pulse">
      <div className="flex items-center space-x-2 mb-6">
        <div className="h-3 w-10 bg-stone-200 rounded" />
        <div className="h-3 w-3 bg-stone-200 rounded" />
        <div className="h-3 w-16 bg-stone-200 rounded" />
      </div>

      <div className="space-y-3 mb-8">
        <div className="h-8 w-64 bg-stone-200 rounded" />
        <div className="h-4 w-full max-w-xl bg-stone-100 rounded" />
      </div>

      <div className="flex flex-wrap gap-2 mb-8">
        <div className="h-9 w-20 rounded-full bg-stone-200" />
        <div className="h-9 w-24 rounded-full bg-stone-200" />
        <div className="h-9 w-28 rounded-full bg-stone-200" />
        <div className="h-9 w-24 rounded-full bg-stone-200" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="aspect-[3/4] rounded-2xl bg-stone-200" />
        <div className="aspect-[3/4] rounded-2xl bg-stone-200" />
        <div className="aspect-[3/4] rounded-2xl bg-stone-200" />
        <div className="aspect-[3/4] rounded-2xl bg-stone-200" />
      </div>
    </div>
  );
}
