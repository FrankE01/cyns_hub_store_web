import { Suspense } from "react";
import { Metadata } from "next";
import { fetchCategories } from "../../../../lib/api";
import ShopSkeleton from "../../../../components/shop/ShopSkeleton";
import {
  CategoryContent,
  type CategoryPageProps,
} from "./CategoryContent";

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { category } = await params;
  const categories = await fetchCategories();
  const categoryMeta = categories.find(
    (c) => c.slug.toLowerCase() === (category || "").toLowerCase()
  );

  const title = categoryMeta
    ? `${categoryMeta.name} | Cyn's Hub`
    : `${(category || "").replace("-", " ")} | Cyn's Hub`;

  return {
    title,
    description:
      categoryMeta?.description || "Curated female fashion silhouettes for effortless luxury.",
  };
}

export default function CategoryPage({ params }: CategoryPageProps) {
  return (
    <Suspense fallback={<ShopSkeleton />}>
      <CategoryContent params={params} />
    </Suspense>
  );
}
