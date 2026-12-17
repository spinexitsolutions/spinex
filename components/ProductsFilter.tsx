"use client";

import { useMemo, useState } from "react";
import ProductsGrid from "@/components/ProductsGrid";
import type { Product } from "@/lib/content";

// Products page: filter chips by industry (Admin → Products → Filter group), then the cards.
export default function ProductsFilter({ products, whatsapp }: { products: Product[]; whatsapp: string }) {
  const groups = useMemo(() => Array.from(new Set(products.map((p) => (p.group || "").trim()).filter(Boolean))), [products]);
  const [group, setGroup] = useState("");
  const list = group ? products.filter((p) => (p.group || "").trim() === group) : products;

  return (
    <>
      {groups.length > 1 && (
        <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Filter products by industry">
          {["", ...groups].map((g) => (
            <button
              key={g || "all"}
              type="button"
              aria-pressed={group === g}
              onClick={() => setGroup(g)}
              className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors ${group === g ? "border-ink bg-ink text-white" : "border-line text-muted hover:border-ink hover:text-ink"}`}
            >
              {g || `All (${products.length})`}
            </button>
          ))}
        </div>
      )}
      <ProductsGrid products={list} whatsapp={whatsapp} />
    </>
  );
}
