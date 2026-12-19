import { notFound } from "next/navigation";
import { fetchCategories, fetchProducts } from "../../../../lib/api";
import ShopClient from "../../../../components/shop/ShopClient";

export interface CategoryPageProps {
  params: Promise<{ category: string }>;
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
