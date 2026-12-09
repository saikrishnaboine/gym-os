import { z } from "zod";

import { demoPortalConfig } from "@/lib/demo-data";
import { isSupabaseConfigured } from "@/lib/staff-access";
import { createClient } from "@/lib/supabase/server";

const CoachPlanSchema = z.object({
  gymSlug: z.string().regex(/^[a-z0-9-]{1,80}$/),
  profileId: z.string().uuid(),
  dailyCalories: z.number().int().min(800).max(6000),
  proteinGrams: z.number().int().min(20).max(400),
  planTitle: z.string().trim().min(1).max(100),
});

export async function POST(request: Request) {
  const parsed = CoachPlanSchema.safeParse(await request.json());
  if (!parsed.success) {
    return Response.json({ error: "The plan or macro values are invalid." }, { status: 400 });
  }
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Supabase plan editing is not configured." }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return Response.json({ error: "Sign in with a staff account to edit member plans." }, { status: 401 });
  }

  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .select("id")
    .eq("slug", parsed.data.gymSlug)
    .maybeSingle();
  if (tenantError) {
    return Response.json({ error: "Could not load this club." }, { status: 500 });
  }
  if (!tenant) {
    return Response.json({ error: "Club not found." }, { status: 404 });
  }

  const { data: membership, error: membershipError } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("tenant_id", tenant.id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (membershipError) {
    return Response.json({ error: "Could not verify your staff role." }, { status: 500 });
  }
  if (membership?.role !== "owner" && membership?.role !== "coach") {
    return Response.json({ error: "Only club owners and coaches can edit plans." }, { status: 403 });
  }

  const { data: profile, error: profileError } = await supabase
    .from("member_profiles")
    .select("id, user_id, portal_config")
    .eq("tenant_id", tenant.id)
    .eq("id", parsed.data.profileId)
    .maybeSingle();
  if (profileError) {
    return Response.json({ error: "Could not load the member profile." }, { status: 500 });
  }
  if (!profile) {
    return Response.json({ error: "Member profile not found in this club." }, { status: 404 });
  }

  const existingConfig =
    typeof profile.portal_config === "object" && profile.portal_config !== null
      ? profile.portal_config
      : {};
  const { error: updateProfileError } = await supabase
    .from("member_profiles")
    .update({
      portal_config: {
        ...demoPortalConfig,
        ...existingConfig,
        dailyCalories: parsed.data.dailyCalories,
        proteinGrams: parsed.data.proteinGrams,
      },
    })
    .eq("tenant_id", tenant.id)
    .eq("id", profile.id);
  if (updateProfileError) {
    return Response.json({ error: "Could not save member macros." }, { status: 500 });
  }

  const { data: plan, error: planReadError } = await supabase
    .from("workout_plans")
    .select("id, schedule_json")
    .eq("tenant_id", tenant.id)
    .eq("user_id", profile.user_id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (planReadError) {
    return Response.json({ error: "Macros saved, but the training block could not be loaded." }, { status: 500 });
  }
  if (plan) {
    const schedule =
      typeof plan.schedule_json === "object" && plan.schedule_json !== null
        ? plan.schedule_json
        : {};
    const { error: updatePlanError } = await supabase
      .from("workout_plans")
      .update({
        title: parsed.data.planTitle,
        schedule_json: { ...schedule, splitName: parsed.data.planTitle },
      })
      .eq("tenant_id", tenant.id)
      .eq("id", plan.id);
    if (updatePlanError) {
      return Response.json({ error: "Macros saved, but the training block could not be updated." }, { status: 500 });
    }
  }

  return Response.json({ ok: true });
}
