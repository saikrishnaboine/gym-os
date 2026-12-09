import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import { WorkoutPlayer } from "@/components/workout/WorkoutPlayer";
import { MesocyclePlanSchema, type MesocyclePlan } from "@/lib/ai/schemas";
import { createClient } from "@/lib/supabase/server";

type WorkoutPageProps = {
  params: Promise<{ gymSlug: string; dayIndex: string }>;
};

const demoPlan: MesocyclePlan = {
  splitName: "Adaptive Full Body",
  weeklyDays: [
    {
      dayNumber: 1,
      title: "Full Body A",
      focusArea: "Progressive compound training",
      exercises: [
        {
          name: "Back Squat",
          sets: 4,
          repRange: "6-10",
          restSeconds: 120,
          targetRpe: 8,
          biomechanicalCue: "Keep the trunk braced and control the full range.",
        },
        {
          name: "Dumbbell Row",
          sets: 3,
          repRange: "8-12",
          restSeconds: 90,
          targetRpe: 8,
          biomechanicalCue: "Lead with the elbows and keep the ribs stacked.",
        },
      ],
    },
  ],
};

export const instant = false;

export default async function WorkoutPage({ params }: WorkoutPageProps) {
  const { gymSlug, dayIndex: dayIndexParam } = await params;
  const dayIndex = Number(dayIndexParam);
  if (!Number.isInteger(dayIndex) || dayIndex < 0) notFound();

  let plan: MesocyclePlan | null = null;
  const cookieStore = await cookies();
  const demoCookie = cookieStore.get("gym-os-onboarding")?.value;
  if (demoCookie) {
    try {
      const parsed = JSON.parse(demoCookie);
      if (parsed.gymSlug === gymSlug) {
        const validated = MesocyclePlanSchema.safeParse(parsed.mesocyclePlan);
        if (validated.success) plan = validated.data;
      }
    } catch {
      plan = null;
    }
  }

  if (
    !plan &&
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  ) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: tenant } = await supabase
          .from("tenants")
          .select("id")
          .eq("slug", gymSlug)
          .maybeSingle();
        if (tenant) {
          const { data: workoutPlan } = await supabase
            .from("workout_plans")
            .select("schedule_json")
            .eq("tenant_id", tenant.id)
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (workoutPlan?.schedule_json) {
            const validated = MesocyclePlanSchema.safeParse(
              workoutPlan.schedule_json,
            );
            if (validated.success) plan = validated.data;
          }
        }
      }
    } catch {
      plan = null;
    }
  }

  if (!plan) plan = demoPlan;
  if (!plan.weeklyDays[dayIndex]) notFound();

  const swapCookie = cookieStore.get("gym-os-exercise-swaps")?.value;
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
  if (swapCookie) {
    try {
      const swaps = JSON.parse(swapCookie);
      if (Array.isArray(swaps)) {
        for (const swap of swaps) {
          if (swap.gymSlug === gymSlug && swap.dayIndex === dayIndex) {
            initialSwaps[swap.exerciseName] = {
              ...swap.replacement,
              safetyRationale: swap.safetyRationale,
            };
          }
        }
      }
    } catch {
      // Ignore malformed demo swap data.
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
