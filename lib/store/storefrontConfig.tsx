"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Category, StorefrontSections } from "../types";
import {
  DEFAULT_STOREFRONT_SECTIONS,
  fetchCategories,
  fetchStorefrontConfig,
} from "../api";

interface StorefrontConfigContextType {
  sections: StorefrontSections;
  categories: Category[];
  isLoading: boolean;
}

const StorefrontConfigContext = createContext<StorefrontConfigContextType>({
  sections: DEFAULT_STOREFRONT_SECTIONS,
  categories: [],
  isLoading: false,
});

export function StorefrontConfigProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sections, setSections] = useState<StorefrontSections>(
    DEFAULT_STOREFRONT_SECTIONS
  );
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void Promise.all([fetchStorefrontConfig(), fetchCategories()])
      .then(([cfg, cats]) => {
        if (!active) return;
        setSections(cfg);
        setCategories(cats);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(
    () => ({ sections, categories, isLoading }),
    [sections, categories, isLoading]
  );

  return (
    <StorefrontConfigContext.Provider value={value}>
      {children}
    </StorefrontConfigContext.Provider>
  );
}

export function useStorefrontConfig() {
  return useContext(StorefrontConfigContext);
}
