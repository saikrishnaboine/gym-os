"use client";

import { useRouter } from "next/navigation";

import { gymBrands } from "@/lib/brands";

export function BrandSwitcher({ currentSlug }: { currentSlug: string }) {
  const router = useRouter();

  return (
    <label className="sr-only">
      Switch club
      <select
        aria-label="Switch club"
        value={gymBrands.some((brand) => brand.slug === currentSlug) ? currentSlug : "axon-fit"}
        onChange={(event) => router.push(`/portal/${event.target.value}`)}
        className="h-9 max-w-36 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 sm:max-w-44 sm:px-3 sm:text-sm"
      >
        {gymBrands.map((brand) => (
          <option key={brand.slug} value={brand.slug}>
            {brand.name}
          </option>
        ))}
      </select>
    </label>
  );
}
