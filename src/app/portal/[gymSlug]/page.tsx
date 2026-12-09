import { cookies } from "next/headers";

import { MemberWorkspaces } from "@/components/portal/MemberWorkspaces";
import {
  MemberPortalConfigSchema,
  MesocyclePlanSchema,
  type MemberPortalConfig,
  type MesocyclePlan,
} from "@/lib/ai/schemas";
import { demoPlan, demoPortalConfig } from "@/lib/demo-data";
import { isSupabaseConfigured } from "@/lib/staff-access";
import { createClient } from "@/lib/supabase/server";

type PortalPageProps = {
  params: Promise<{ gymSlug: string }>;
};

export default async function PortalDashboard({ params }: PortalPageProps) {
  const { gymSlug } = await params;
  const cookieStore = await cookies();
  const demoCookie = cookieStore.get("gym-os-onboarding")?.value;

  let portalConfig: MemberPortalConfig | null = null;
  let mesocyclePlan: MesocyclePlan | null = null;
  let memberName = "";

  if (demoCookie) {
    try {
      const demo: unknown = JSON.parse(demoCookie);
      if (typeof demo === "object" && demo !== null && "gymSlug" in demo && demo.gymSlug === gymSlug) {
        if ("portalConfig" in demo) {
          const parsed = MemberPortalConfigSchema.safeParse(demo.portalConfig);
          if (parsed.success) portalConfig = parsed.data;
        }
        if ("mesocyclePlan" in demo) {
          const parsed = MesocyclePlanSchema.safeParse(demo.mesocyclePlan);
          if (parsed.success) mesocyclePlan = parsed.data;
        }
        if (
          "answers" in demo &&
          typeof demo.answers === "object" &&
          demo.answers !== null &&
          "fullName" in demo.answers &&
          typeof demo.answers.fullName === "string"
        ) {
          memberName = demo.answers.fullName;
        }
      }
    } catch {
      // Ignore malformed onboarding demo data and show the seeded club experience.
    }
  }

  if (isSupabaseConfigured() && (!portalConfig || !mesocyclePlan)) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) {
        console.error("Could not verify the member session:", userError.message);
      } else if (user) {
        const { data: tenant, error: tenantError } = await supabase
          .from("tenants")
          .select("id")
          .eq("slug", gymSlug)
          .maybeSingle();

        if (tenantError) {
          console.error("Could not load the member's club:", tenantError.message);
        } else if (tenant) {
          const { data: profile, error: profileError } = await supabase
            .from("member_profiles")
            .select("portal_config")
            .eq("tenant_id", tenant.id)
            .eq("user_id", user.id)
            .maybeSingle();

          if (profileError) {
            console.error("Could not load the member profile:", profileError.message);
          } else if (profile?.portal_config) {
            const parsed = MemberPortalConfigSchema.safeParse(profile.portal_config);
            if (parsed.success) portalConfig = parsed.data;
          }

          const { data: plan, error: planError } = await supabase
            .from("workout_plans")
            .select("schedule_json")
            .eq("tenant_id", tenant.id)
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (planError) {
            console.error("Could not load the member workout plan:", planError.message);
          } else if (plan?.schedule_json) {
            const parsed = MesocyclePlanSchema.safeParse(plan.schedule_json);
            if (parsed.success) mesocyclePlan = parsed.data;
          }
        }
      }
    } catch (error) {
      console.error("Could not connect to Supabase while loading the member portal:", error);
    }
  }

  return (
    <MemberWorkspaces
      gymSlug={gymSlug}
      memberName={memberName}
      plan={mesocyclePlan ?? demoPlan}
      portalConfig={portalConfig ?? demoPortalConfig}
      supabaseConfigured={isSupabaseConfigured()}
    />
  );
}
