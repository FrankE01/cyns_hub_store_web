import { notFound } from "next/navigation";
import { fetchProductBySlug, fetchRelatedProducts } from "../../../../lib/api";
import ProductDetailsClient from "../../../../components/pdp/ProductDetailsClient";

export async function ProductContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await fetchProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const relatedProducts = await fetchRelatedProducts(product, 4);

  return <ProductDetailsClient product={product} relatedProducts={relatedProducts} />;
}
