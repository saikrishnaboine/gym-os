import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { z } from "zod";

import { WorkoutPlayer } from "@/components/workout/WorkoutPlayer";
import { MesocyclePlanSchema, type MesocyclePlan } from "@/lib/ai/schemas";
import { demoPlan } from "@/lib/demo-data";
import { isSupabaseConfigured } from "@/lib/staff-access";
import { createClient } from "@/lib/supabase/server";

type WorkoutPageProps = {
  params: Promise<{ gymSlug: string; dayIndex: string }>;
};

const SavedSwapSchema = z.object({
  gymSlug: z.string(),
  dayIndex: z.number().int(),
  exerciseName: z.string(),
  replacement: z.object({
    name: z.string(),
    sets: z.number(),
    repRange: z.string(),
    restSeconds: z.number(),
    targetRpe: z.number(),
    biomechanicalCue: z.string(),
  }),
  safetyRationale: z.string(),
});

export default async function WorkoutPage({ params }: WorkoutPageProps) {
  const { gymSlug, dayIndex: dayIndexParam } = await params;
  const dayIndex = Number(dayIndexParam);
  if (!Number.isInteger(dayIndex) || dayIndex < 0) notFound();

  let plan: MesocyclePlan | null = null;
  const cookieStore = await cookies();
  const demoCookie = cookieStore.get("gym-os-onboarding")?.value;
  if (demoCookie) {
    try {
      const parsed: unknown = JSON.parse(demoCookie);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        "gymSlug" in parsed &&
        parsed.gymSlug === gymSlug &&
        "mesocyclePlan" in parsed
      ) {
        const validated = MesocyclePlanSchema.safeParse(parsed.mesocyclePlan);
        if (validated.success) plan = validated.data;
      }
    } catch {
      plan = null;
    }
  }

  if (!plan && isSupabaseConfigured()) {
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
        console.error("Could not load the workout club:", tenantError.message);
      } else if (tenant) {
        const { data: workoutPlan, error: planError } = await supabase
          .from("workout_plans")
          .select("schedule_json")
          .eq("tenant_id", tenant.id)
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (planError) {
          console.error("Could not load the workout plan:", planError.message);
        } else if (workoutPlan?.schedule_json) {
          const validated = MesocyclePlanSchema.safeParse(workoutPlan.schedule_json);
          if (validated.success) plan = validated.data;
        }
      }
    }
  }

  plan ??= demoPlan;
  if (!plan.weeklyDays[dayIndex]) notFound();

  const initialSwaps: Record<
    string,
    {
      name: string;
      sets: number;
      repRange: string;
      restSeconds: number;
      targetRpe: number;
      biomechanicalCue: string;
      safetyRationale: string;
    }
  > = {};
  const swapCookie = cookieStore.get("gym-os-exercise-swaps")?.value;
  if (swapCookie) {
    try {
      const parsed = z.array(SavedSwapSchema).safeParse(JSON.parse(swapCookie));
      if (parsed.success) {
        for (const swap of parsed.data) {
          if (swap.gymSlug === gymSlug && swap.dayIndex === dayIndex) {
            initialSwaps[swap.exerciseName] = {
              ...swap.replacement,
              safetyRationale: swap.safetyRationale,
            };
          }
        }
      }
    } catch {
      console.error("Could not parse the saved exercise substitutions.");
    }
  }

  return (
    <WorkoutPlayer
      gymSlug={gymSlug}
      dayIndex={dayIndex}
      plan={plan}
      initialSwaps={initialSwaps}
    />
  );
}
