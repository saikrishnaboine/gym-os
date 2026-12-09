import { openai } from "@ai-sdk/openai";
import { generateObject } from "ai";
import { cookies } from "next/headers";
import { z } from "zod";

import {
  ExerciseSwapSchema,
  MesocyclePlanSchema,
  type ExerciseSwap,
  type MesocyclePlan,
} from "@/lib/ai/schemas";
import {
  generateEmbedding,
  queryInjuryMemories,
  storeInjuryMemory,
} from "@/lib/ai/memory";
import { createClient } from "@/lib/supabase/server";

const SwapRequestSchema = z.object({
  exerciseName: z.string().trim().min(1).max(100),
  focusArea: z.string().trim().min(1).max(100),
  painDescription: z.string().trim().min(3).max(500),
  availableEquipment: z.string().trim().max(500),
  gymSlug: z.string().trim().min(1).max(100),
  dayIndex: z.number().int().min(0).max(6),
});

function fallbackSwap(
  request: z.infer<typeof SwapRequestSchema>,
): ExerciseSwap {
  const pain = request.painDescription.toLowerCase();
  const equipment = request.availableEquipment.toLowerCase();

  if (pain.includes("shoulder") || pain.includes("bench") || pain.includes("press")) {
    return {
      replacementExercise: equipment.includes("machine")
        ? "Neutral-Grip Chest Press Machine"
        : "Chest-Supported Dumbbell Row",
      sets: 3,
      repRange: "8-12",
      restSeconds: 90,
      targetRpe: 7,
      biomechanicalCue:
        "Keep the shoulder blades supported and stop before pinching or pain.",
      safetyRationale:
        "Uses a joint-friendly, pain-free pressing or upper-back pattern while preserving upper-body training stimulus.",
    };
  }

  if (pain.includes("knee") || pain.includes("squat") || pain.includes("lunge")) {
    return {
      replacementExercise: equipment.includes("bike")
        ? "Low-Impact Stationary Bike Intervals"
        : "Seated Leg Extension",
      sets: 3,
      repRange: "10-15",
      restSeconds: 75,
      targetRpe: 7,
      biomechanicalCue:
        "Use a controlled range and avoid any position that reproduces knee pain.",
      safetyRationale:
        "Preserves lower-body loading while reducing knee flexion and joint stress.",
    };
  }

  if (pain.includes("back") || pain.includes("row") || pain.includes("deadlift")) {
    return {
      replacementExercise: equipment.includes("machine")
        ? "Chest-Supported Machine Row"
        : "Incline Dumbbell Curl",
      sets: 3,
      repRange: "10-15",
      restSeconds: 75,
      targetRpe: 7,
      biomechanicalCue:
        "Keep the torso supported and avoid any twisting or loaded spinal flexion.",
      safetyRationale:
        "Reduces spinal loading while retaining back or accessory training stimulus.",
    };
  }

  return {
    replacementExercise: "Unloaded Tempo Movement",
    sets: 3,
    repRange: "10-12",
    restSeconds: 60,
    targetRpe: 6,
    biomechanicalCue:
      "Move slowly through a comfortable range and stop at the first sign of pain.",
    safetyRationale:
      "Provides a low-risk movement substitution until the affected joint is assessed.",
  };
}

export async function POST(request: Request) {
  const parsed = SwapRequestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return Response.json(
      { ok: false, error: "Invalid exercise swap request", issues: parsed.error.issues },
      { status: 400 },
    );
  }
  const payload = parsed.data;
  const memoryText =
    `${payload.exerciseName}: ${payload.painDescription} (${payload.focusArea})`;
  const embedding = await generateEmbedding(memoryText);

  await storeInjuryMemory({
    gymSlug: payload.gymSlug,
    content: memoryText,
    embedding,
  });
  const memories = await queryInjuryMemories({
    gymSlug: payload.gymSlug,
    queryEmbedding: embedding,
    limit: 3,
  });

  let swap: ExerciseSwap;
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey && apiKey !== "your_openai_api_key_here") {
    try {
      const generated = await generateObject({
        model: openai("gpt-4o-mini"),
        schema: ExerciseSwapSchema,
        prompt: `Provide one joint-friendly exercise substitution.
Exercise: ${payload.exerciseName}
Training stimulus/focus: ${payload.focusArea}
Pain: ${payload.painDescription}
Available equipment: ${payload.availableEquipment || "bodyweight and basic gym equipment"}
Similar injury history: ${memories.map((memory) => memory.content).join(" | ") || "none"}
Preserve the training stimulus, avoid provocative ranges, and include a concise safety rationale.`,
      });
      swap = generated.object;
    } catch (error) {
      console.error("[ai-swap] OpenAI generation failed", error);
      swap = fallbackSwap(payload);
    }
  } else {
    swap = fallbackSwap(payload);
  }

  const replacement = {
    name: swap.replacementExercise,
    sets: swap.sets,
    repRange: swap.repRange,
    restSeconds: swap.restSeconds,
    targetRpe: swap.targetRpe,
    biomechanicalCue: swap.biomechanicalCue,
  };
  let persisted = false;

  if (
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
          .eq("slug", payload.gymSlug)
          .maybeSingle();
        if (tenant) {
          const { data: plan } = await supabase
            .from("workout_plans")
            .select("id, schedule_json")
            .eq("tenant_id", tenant.id)
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (plan?.schedule_json) {
            const parsedPlan = MesocyclePlanSchema.safeParse(plan.schedule_json);
            if (parsedPlan.success) {
              const mesocycle = parsedPlan.data as MesocyclePlan;
              const day = mesocycle.weeklyDays[payload.dayIndex];
              if (day) {
                day.exercises = day.exercises.map((exercise) =>
                  exercise.name === payload.exerciseName ? replacement : exercise,
                );
                const { error } = await supabase
                  .from("workout_plans")
                  .update({ schedule_json: mesocycle })
                  .eq("id", plan.id);
                persisted = !error;
              }
            }
          }
        }
      }
    } catch (error) {
      console.error("[ai-swap] Plan update failed", error);
    }
  }

  const cookieStore = await cookies();
  const existingValue = cookieStore.get("gym-os-exercise-swaps")?.value;
  let swaps: Array<{
    gymSlug: string;
    dayIndex: number;
    exerciseName: string;
    replacement: typeof replacement;
    safetyRationale: string;
  }> = [];
  if (existingValue) {
    try {
      const parsedCookie = JSON.parse(existingValue);
      if (Array.isArray(parsedCookie)) swaps = parsedCookie;
    } catch {
      swaps = [];
    }
  }
  const filtered = swaps.filter(
    (item) =>
      !(
        item.gymSlug === payload.gymSlug &&
        item.dayIndex === payload.dayIndex &&
        item.exerciseName === payload.exerciseName
      ),
  );
  cookieStore.set(
    "gym-os-exercise-swaps",
    JSON.stringify([
      ...filtered,
      {
        gymSlug: payload.gymSlug,
        dayIndex: payload.dayIndex,
        exerciseName: payload.exerciseName,
        replacement,
        safetyRationale: swap.safetyRationale,
      },
    ]),
    {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    },
  );

  const onboardingValue = cookieStore.get("gym-os-onboarding")?.value;
  if (onboardingValue) {
    try {
      const onboarding = JSON.parse(onboardingValue);
      if (onboarding.gymSlug === payload.gymSlug) {
        const validated = MesocyclePlanSchema.safeParse(
          onboarding.mesocyclePlan,
        );
        if (validated.success) {
          const plan = validated.data;
          const day = plan.weeklyDays[payload.dayIndex];
          if (day) {
            day.exercises = day.exercises.map((exercise) =>
              exercise.name === payload.exerciseName ? replacement : exercise,
            );
            cookieStore.set(
              "gym-os-onboarding",
              JSON.stringify({ ...onboarding, mesocyclePlan: plan }),
              {
                httpOnly: true,
                sameSite: "lax",
                path: "/",
                maxAge: 60 * 60 * 24 * 30,
              },
            );
          }
        }
      }
    } catch {
      // Preserve the swap cookie even if demo onboarding data is malformed.
    }
  }

  return Response.json({
    ok: true,
    persisted,
    ...swap,
  });
}
