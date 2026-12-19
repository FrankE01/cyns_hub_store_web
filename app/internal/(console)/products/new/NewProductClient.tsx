"use client";

import React, { useEffect, useState } from "react";
import ProductForm from "../../../../../components/admin/ProductForm";
import { adminListCategories } from "../../../../../lib/api";
import type { Category } from "../../../../../lib/types";

export default function NewProductPage() {
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    let active = true;
    void adminListCategories()
      .then((cats) => {
        if (active) setCategories(cats);
      })
      .catch(() => {
        // Fallback to empty list
      });
    return () => {
      active = false;
    };
  }, []);

  return <ProductForm categories={categories} isEdit={false} />;
}
