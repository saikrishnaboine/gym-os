import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { Dumbbell } from "lucide-react";

import { BrandSwitcher } from "@/components/portal/BrandSwitcher";
import { StaffAccessButton } from "@/components/portal/StaffAccess";
import { getGymBrand } from "@/lib/brands";
import { isSupabaseConfigured } from "@/lib/staff-access";
import { createClient } from "@/lib/supabase/server";

type PortalLayoutProps = {
  children: ReactNode;
  params: Promise<{ gymSlug: string }>;
};

export const instant = false;

export default async function PortalLayout({
  children,
  params,
}: PortalLayoutProps) {
  const { gymSlug } = await params;
  const brand = getGymBrand(gymSlug);
  let gymName = brand.name;
  let primaryColor = brand.primaryColor;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("tenants")
        .select("name, primary_color")
        .eq("slug", gymSlug)
        .maybeSingle();

      if (error) {
        console.error("Could not load club branding:", error.message);
      } else if (data) {
        gymName = data.name;
        primaryColor = data.primary_color || primaryColor;
      }
    } catch (error) {
      console.error("Could not connect to Supabase while loading club branding:", error);
    }
  }

  const brandStyle = {
    "--brand-primary": primaryColor,
    "--brand-primary-soft": `color-mix(in srgb, ${primaryColor} 10%, white)`,
  } as CSSProperties;

  return (
    <div
      style={brandStyle}
      className="min-h-screen bg-[#faf9f6] text-slate-950"
    >
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href={`/portal/${gymSlug}`} className="flex min-w-0 items-center gap-3">
            <div
              className="flex size-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
              style={{ backgroundColor: "var(--brand-primary)" }}
            >
              {gymName.charAt(0).toUpperCase()}
            </div>
            <span className="truncate font-heading text-sm font-bold sm:text-base">{gymName}</span>
          </Link>
          <nav className="flex items-center gap-2">
            <BrandSwitcher currentSlug={gymSlug} />
            <Link
              href={`/portal/${gymSlug}`}
              className="flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 sm:w-auto sm:gap-2 sm:px-3"
              aria-label="Member Portal"
            >
              <Dumbbell className="size-4" />
              <span className="hidden text-sm font-medium sm:inline">Member</span>
            </Link>
            <StaffAccessButton
              gymSlug={gymSlug}
              demoMode={!isSupabaseConfigured()}
            />
          </nav>
        </div>
      </header>
      {children}
    </div>
  );
}
