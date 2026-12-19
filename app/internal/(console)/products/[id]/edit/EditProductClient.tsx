"use client";

import React, { useEffect, useState } from "react";
import AdminLink from "../../../../../../components/admin/AdminLink";
import { Loader2 } from "lucide-react";
import ProductForm from "../../../../../../components/admin/ProductForm";
import { adminGetProduct, adminListCategories } from "../../../../../../lib/api";
import type { Category, Product } from "../../../../../../lib/types";

export default function EditProductClient({ id }: { id: string }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void Promise.all([adminGetProduct(id).catch(() => null), adminListCategories().catch(() => [])])
      .then(([prod, cats]) => {
        if (!active) return;
        setProduct(prod);
        setCategories(cats);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="py-16 text-center text-xs text-stone-400 flex items-center justify-center space-x-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Loading product...</span>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="bg-white p-12 rounded-xl border border-[#EBE5DC] text-center max-w-md mx-auto space-y-3">
        <h2 className="font-serif text-lg font-medium text-stone-900">
          Silhouette Not Found
        </h2>
        <p className="text-xs text-stone-500">
          The requested product ID &quot;{id}&quot; does not exist in the active catalog.
        </p>
        <AdminLink
          href="/products"
          className="inline-block mt-2 px-4 py-2 bg-stone-900 text-white rounded-lg text-xs font-semibold uppercase tracking-wider"
        >
          Return to Catalog
        </AdminLink>
      </div>
    );
  }

  return (
    <ProductForm initialProduct={product} categories={categories} isEdit={true} />
  );
}
