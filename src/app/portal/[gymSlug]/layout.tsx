import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { Dumbbell, ShieldCheck } from "lucide-react";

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
  let gymName = "Gym Portal";
  let primaryColor = "#2563eb";

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  ) {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("tenants")
        .select("name, primary_color")
        .eq("slug", gymSlug)
        .maybeSingle();

      if (!error && data) {
        gymName = data.name;
        primaryColor = data.primary_color || primaryColor;
      }
    } catch {
      // Keep the demo-safe fallback when Supabase is not configured.
    }
  }

  const brandStyle = {
    "--brand-primary": primaryColor,
  } as CSSProperties;

  return (
    <div
      style={brandStyle}
      className="min-h-screen bg-slate-50 text-slate-950"
    >
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <div
              className="flex size-9 items-center justify-center rounded-xl text-sm font-bold text-white"
              style={{ backgroundColor: "var(--brand-primary)" }}
            >
              {gymName.charAt(0).toUpperCase()}
            </div>
            <span className="font-semibold">{gymName}</span>
          </div>
          <nav className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
            <Link
              href={`/portal/${gymSlug}`}
              className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-white hover:text-slate-950"
            >
              <Dumbbell className="size-4" />
              <span className="hidden sm:inline">Member Portal</span>
            </Link>
            <Link
              href={`/portal/${gymSlug}/admin`}
              className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-white hover:text-slate-950"
            >
              <ShieldCheck className="size-4" />
              <span className="hidden sm:inline">Gym Owner Admin</span>
            </Link>
          </nav>
        </div>
      </header>
      {children}
    </div>
  );
}
