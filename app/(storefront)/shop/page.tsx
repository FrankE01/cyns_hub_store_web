import { Metadata } from "next";
import { fetchCategories, fetchProducts } from "../../../lib/api";
import ShopClient from "../../../components/shop/ShopClient";

export const metadata: Metadata = {
  title: "Shop All Collections | Cyn's Hub",
  description:
    "Explore our complete curation of effortless linen shirts, tailored blazers, flowing dresses, and artisanal accessories. Ready to ship and pre-order available across Ghana.",
};

export default async function ShopPage() {
  const [{ items: products }, categories] = await Promise.all([
    fetchProducts({ page_size: 100 }),
    fetchCategories(),
  ]);

  return (
    <ShopClient
      products={products}
      categories={categories}
      initialCategory="all"
      categoryTitle="All Collections"
      categoryDescription="Timeless, breathable pieces designed for warm sunlit days and effortless everyday styling."
    />
  );
}
