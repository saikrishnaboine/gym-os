import type { MemberPortalConfig, MesocyclePlan } from "@/lib/ai/schemas";

export const demoPortalConfig: MemberPortalConfig = {
  heroHeadline: "A stronger week starts with your next session.",
  coachNote:
    "Keep every rep smooth today. Build effort gradually and leave one good rep in reserve.",
  activeWidgets: [
    "TodayWorkoutCard",
    "MacroRingCard",
    "ConsistencyHeatmap",
    "StrengthProgressionChart",
    "RecoveryReadinessCard",
  ],
  dailyCalories: 2250,
  proteinGrams: 155,
  carbsGrams: 240,
  fatsGrams: 70,
  focusBadge: "Strength & consistency",
};

export const demoPlan: MesocyclePlan = {
  splitName: "Adaptive Strength · 3 days",
  weeklyDays: [
    {
      dayNumber: 1,
      title: "Full Body A",
      focusArea: "Squat · push · pull",
      exercises: [
        {
          name: "Back Squat",
          sets: 4,
          repRange: "6-10",
          restSeconds: 120,
          targetRpe: 8,
          biomechanicalCue: "Brace evenly and keep the whole foot connected.",
        },
        {
          name: "Dumbbell Bench Press",
          sets: 3,
          repRange: "8-12",
          restSeconds: 90,
          targetRpe: 8,
          biomechanicalCue: "Lower with control and keep wrists stacked.",
        },
        {
          name: "Chest-Supported Row",
          sets: 3,
          repRange: "8-12",
          restSeconds: 90,
          targetRpe: 7.5,
          biomechanicalCue: "Lead with elbows; avoid shrugging at the top.",
        },
      ],
    },
    {
      dayNumber: 2,
      title: "Full Body B",
      focusArea: "Hinge · single-leg · trunk",
      exercises: [
        {
          name: "Romanian Deadlift",
          sets: 4,
          repRange: "6-10",
          restSeconds: 120,
          targetRpe: 8,
          biomechanicalCue: "Keep the bar close and move through the hips.",
        },
        {
          name: "Reverse Lunge",
          sets: 3,
          repRange: "8-10 each",
          restSeconds: 90,
          targetRpe: 7.5,
          biomechanicalCue: "Use a comfortable stride and steady balance.",
        },
        {
          name: "Half-Kneeling Cable Press",
          sets: 3,
          repRange: "10-12",
          restSeconds: 75,
          targetRpe: 7,
          biomechanicalCue: "Keep ribs stacked and resist rotation.",
        },
      ],
    },
    {
      dayNumber: 3,
      title: "Full Body C",
      focusArea: "Press · pull · athletic finish",
      exercises: [
        {
          name: "Trap Bar Deadlift",
          sets: 3,
          repRange: "5-8",
          restSeconds: 150,
          targetRpe: 8,
          biomechanicalCue: "Push the floor away and finish tall.",
        },
        {
          name: "Lat Pulldown",
          sets: 3,
          repRange: "8-12",
          restSeconds: 90,
          targetRpe: 8,
          biomechanicalCue: "Pull elbows toward your pockets without rocking.",
        },
        {
          name: "Landmine Press",
          sets: 3,
          repRange: "8-12 each",
          restSeconds: 75,
          targetRpe: 7.5,
          biomechanicalCue: "Press up and forward with a quiet torso.",
        },
      ],
    },
  ],
};
