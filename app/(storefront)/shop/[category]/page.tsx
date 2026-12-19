import { Suspense } from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchCategories, fetchProducts } from "../../../../lib/api";
import ShopClient from "../../../../components/shop/ShopClient";
import ShopSkeleton from "../../../../components/shop/ShopSkeleton";

interface CategoryPageProps {
  params: Promise<{ category: string }>;
}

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

export async function CategoryContent({ params }: CategoryPageProps) {
  const { category } = await params;
  const cleanCategory = (category || "").toLowerCase();

  const [categories, { items: products }] = await Promise.all([
    fetchCategories(),
    fetchProducts({
      category:
        cleanCategory === "all" || cleanCategory === "new-arrivals"
          ? undefined
          : cleanCategory,
      page_size: 100,
    }),
  ]);

  const categoryMeta = categories.find(
    (c) => c.slug.toLowerCase() === cleanCategory
  );

  if (
    products.length === 0 &&
    !categoryMeta &&
    cleanCategory !== "all" &&
    cleanCategory !== "new-arrivals"
  ) {
    notFound();
  }

  const title = categoryMeta
    ? categoryMeta.name
    : cleanCategory === "new-arrivals"
      ? "New Arrivals"
      : (category || "").replace("-", " ");
  const description =
    categoryMeta?.description ||
    "Curated female fashion silhouettes designed for effortless luxury.";

  return (
    <ShopClient
      products={products}
      categories={categories}
      initialCategory={category}
      categoryTitle={title}
      categoryDescription={description}
    />
  );
}

export default function CategoryPage({ params }: CategoryPageProps) {
  return (
    <Suspense fallback={<ShopSkeleton />}>
      <CategoryContent params={params} />
    </Suspense>
  );
}
