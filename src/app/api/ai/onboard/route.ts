import { openai } from "@ai-sdk/openai";
import { generateObject } from "ai";
import { cookies } from "next/headers";

import {
  OnboardingAnswersSchema,
  OnboardingResultSchema,
  type OnboardingAnswers,
  type OnboardingResult,
} from "@/lib/ai/schemas";
import { createClient } from "@/lib/supabase/server";

function fallbackGenerator(
  answers: OnboardingAnswers,
): OnboardingResult {
  const goalLabels = {
    hypertrophy: ["Muscle Building", "Build strength and size"],
    fat_loss: ["Lean Performance", "Protect muscle while improving conditioning"],
    strength: ["Strength Foundation", "Build force through consistent progressive overload"],
    rehab: ["Return to Training", "Train around limitations with controlled ranges"],
    endurance: ["Engine Builder", "Build repeatable aerobic capacity"],
  } as const;

  const [splitName, coachNote] = goalLabels[answers.goal];
  const calorieTargets = {
    hypertrophy: [2600, 180, 320, 70],
    fat_loss: [2200, 170, 220, 70],
    strength: [2500, 180, 280, 75],
    rehab: [2300, 160, 260, 75],
    endurance: [2700, 170, 340, 75],
  } as const;
  const [dailyCalories, proteinGrams, carbsGrams, fatsGrams] =
    calorieTargets[answers.goal];

  const dayTitles = answers.daysPerWeek <= 3
    ? ["Full Body A", "Full Body B", "Full Body C"]
    : ["Upper Power", "Lower Strength", "Upper Volume", "Lower Volume", "Full Body", "Conditioning"];

  return {
    portalConfig: {
      heroHeadline: `Welcome, ${answers.fullName}. Your ${splitName} phase starts now.`,
      coachNote,
      activeWidgets: [
        "TodayWorkoutCard",
        "MacroRingCard",
        "ConsistencyHeatmap",
        ...(answers.goal === "strength"
          ? ["StrengthProgressionChart"] as const
          : answers.goal === "rehab"
            ? ["RecoveryReadinessCard"] as const
            : []),
      ] as OnboardingResult["portalConfig"]["activeWidgets"],
      dailyCalories,
      proteinGrams,
      carbsGrams,
      fatsGrams,
      focusBadge: answers.goal.replace("_", " "),
    },
    mesocyclePlan: {
      splitName,
      weeklyDays: dayTitles.slice(0, answers.daysPerWeek).map((title, index) => ({
        dayNumber: index + 1,
        title,
        focusArea: answers.goal === "rehab"
          ? "Controlled movement"
          : answers.goal === "endurance"
            ? "Conditioning and compound strength"
            : "Progressive compound training",
        exercises: [
          {
            name: answers.availableEquipment.toLowerCase().includes("barbell")
              ? "Back Squat"
              : "Goblet Squat",
            sets: answers.experienceLevel === "advanced" ? 5 : 4,
            repRange: "6-10",
            restSeconds: 120,
            targetRpe: answers.experienceLevel === "beginner" ? 7 : 8,
            biomechanicalCue:
              answers.injuries.trim()
                ? "Use a pain-free range and stop before compensation."
                : "Keep the trunk braced and control the full range.",
          },
          {
            name: "Dumbbell or Cable Row",
            sets: 3,
            repRange: "8-12",
            restSeconds: 90,
            targetRpe: 8,
            biomechanicalCue: "Lead with the elbows and keep the ribs stacked.",
          },
        ],
      })),
    },
  };
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  const body = await request.json();
  const answers = OnboardingAnswersSchema.parse({
    ...body.answers,
    gymSlug: undefined,
  });
  const gymSlug =
    typeof body.gymSlug === "string" ? body.gymSlug : "apex-performance";

  let result: OnboardingResult;
  let source = "fallback";
  let tokenUsage: unknown = null;

  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey && apiKey !== "your_openai_api_key_here") {
    try {
      const generated = await generateObject({
        model: openai("gpt-4o-mini"),
        schema: OnboardingResultSchema,
        prompt: `Create a safe personalized gym onboarding plan.
Answers: ${JSON.stringify(answers)}
Respect injuries and available equipment. Use only practical exercises.
Choose 3-5 active widgets and realistic macro targets.`,
      });
      result = generated.object;
      source = "openai";
      tokenUsage = generated.usage;
    } catch (error) {
      console.error("[ai-onboard] OpenAI generation failed", error);
      result = fallbackGenerator(answers);
    }
  } else {
    result = fallbackGenerator(answers);
  }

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
      .eq("slug", gymSlug)
      .maybeSingle();

    if (tenant) {
      const { data: profile, error: profileError } = await supabase
        .from("member_profiles")
        .upsert(
          {
            tenant_id: tenant.id,
            user_id: user.id,
            fitness_goal: answers.goal,
            portal_config: result.portalConfig,
          },
          { onConflict: "tenant_id,user_id" },
        )
        .select("id")
        .single();

      if (!profileError && profile) {
        const { data: existingPlan } = await supabase
          .from("workout_plans")
          .select("id")
          .eq("tenant_id", tenant.id)
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        const planValues = {
          tenant_id: tenant.id,
          user_id: user.id,
          member_profile_id: profile.id,
          title: result.mesocyclePlan.splitName,
          schedule_json: result.mesocyclePlan,
        };
        const planResult = existingPlan
          ? await supabase
              .from("workout_plans")
              .update(planValues)
              .eq("id", existingPlan.id)
          : await supabase.from("workout_plans").insert(planValues);

        persisted = !planResult.error;
      }
    }
  }
  }

  const cookieStore = await cookies();
  cookieStore.set(
    "gym-os-onboarding",
    JSON.stringify({
      gymSlug,
      answers,
      ...result,
    }),
    {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    },
  );

  console.info("[ai-onboard]", {
    latencyMs: Date.now() - startedAt,
    tokenUsage,
    source,
    persisted,
  });

  return Response.json({
    ok: true,
    source,
    persisted,
    redirectTo: `/portal/${gymSlug}`,
  });
}
