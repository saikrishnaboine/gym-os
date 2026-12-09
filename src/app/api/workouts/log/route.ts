import { cookies } from "next/headers";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { autoregulate } from "@/lib/workout-engine/autoregulate";

const SetLogSchema = z.object({
  weightKg: z.number().min(0).max(500),
  reps: z.number().int().min(0).max(100),
  rpe: z.number().min(6).max(10),
  completed: z.boolean(),
});

const ExerciseLogSchema = z.object({
  name: z.string().trim().min(1).max(100),
  targetRepRange: z.string().trim().min(1).max(30),
  painFlagged: z.boolean(),
  sets: z.array(SetLogSchema).min(1).max(12),
});

const WorkoutLogSchema = z.object({
  gymSlug: z.string().trim().min(1).max(100),
  dayIndex: z.number().int().min(0).max(6),
  exercises: z.array(ExerciseLogSchema).min(1).max(12),
  notes: z.string().trim().max(1000).optional(),
});

export async function POST(request: Request) {
  const parsed = WorkoutLogSchema.safeParse(await request.json());
  if (!parsed.success) {
    return Response.json(
      { ok: false, error: "Invalid workout log", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const payload = parsed.data;
  const targets = payload.exercises.map((exercise) =>
    autoregulate({
      exerciseName: exercise.name,
      targetRepRange: exercise.targetRepRange,
      sets: exercise.sets,
      painFlagged: exercise.painFlagged,
    }),
  );

  const logJson = {
    dayIndex: payload.dayIndex,
    exercises: payload.exercises,
    targets,
  };
  let persisted = false;

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  ) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: tenant } = await supabase
        .from("tenants")
        .select("id")
        .eq("slug", payload.gymSlug)
        .maybeSingle();

      if (tenant) {
        const { data: profile } = await supabase
          .from("member_profiles")
          .select("id")
          .eq("tenant_id", tenant.id)
          .eq("user_id", user.id)
          .maybeSingle();

        const { data: plan } = await supabase
          .from("workout_plans")
          .select("id")
          .eq("tenant_id", tenant.id)
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        const { error } = await supabase.from("workout_logs").insert({
          tenant_id: tenant.id,
          user_id: user.id,
          member_profile_id: profile?.id ?? null,
          workout_plan_id: plan?.id ?? null,
          log_json: logJson,
          notes: payload.notes ?? null,
        });
        persisted = !error;
      }
    }
  }

  const cookieStore = await cookies();
  const existingValue = cookieStore.get("gym-os-workout-logs")?.value;
  let existingLogs: unknown[] = [];
  if (existingValue) {
    try {
      existingLogs = JSON.parse(existingValue);
      if (!Array.isArray(existingLogs)) existingLogs = [];
    } catch {
      existingLogs = [];
    }
  }
  cookieStore.set(
    "gym-os-workout-logs",
    JSON.stringify([
      ...existingLogs.slice(-19),
      { gymSlug: payload.gymSlug, ...logJson },
    ]),
    {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    },
  );

  return Response.json({
    ok: true,
    persisted,
    targets,
  });
}
