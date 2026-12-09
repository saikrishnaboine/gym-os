import { z } from "zod";

export const OnboardingAnswersSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  goal: z.enum(["hypertrophy", "fat_loss", "strength", "rehab", "endurance"]),
  daysPerWeek: z.number().int().min(2).max(6),
  experienceLevel: z.enum(["beginner", "intermediate", "advanced"]),
  injuries: z.string().trim().max(500),
  availableEquipment: z.string().trim().max(500),
});

export const MemberPortalConfigSchema = z.object({
  heroHeadline: z.string().trim().min(1).max(160),
  coachNote: z.string().trim().min(1).max(500),
  activeWidgets: z
    .array(
      z.enum([
        "TodayWorkoutCard",
        "MacroRingCard",
        "ConsistencyHeatmap",
        "StrengthProgressionChart",
        "RecoveryReadinessCard",
      ]),
    )
    .min(1)
    .max(5),
  dailyCalories: z.number().int().min(800).max(6000),
  proteinGrams: z.number().int().min(20).max(400),
  carbsGrams: z.number().int().min(20).max(800),
  fatsGrams: z.number().int().min(20).max(250),
  focusBadge: z.string().trim().min(1).max(50),
});

export const WorkoutExerciseSchema = z.object({
  name: z.string().trim().min(1).max(100),
  sets: z.number().int().min(1).max(10),
  repRange: z.string().trim().min(1).max(30),
  restSeconds: z.number().int().min(15).max(900),
  targetRpe: z.number().min(1).max(10),
  biomechanicalCue: z.string().trim().min(1).max(300),
});

export const MesocyclePlanSchema = z.object({
  splitName: z.string().trim().min(1).max(100),
  weeklyDays: z
    .array(
      z.object({
        dayNumber: z.number().int().min(1).max(7),
        title: z.string().trim().min(1).max(100),
        focusArea: z.string().trim().min(1).max(100),
        exercises: z.array(WorkoutExerciseSchema).min(1).max(12),
      }),
    )
    .min(2)
    .max(6),
});

export const OnboardingResultSchema = z.object({
  portalConfig: MemberPortalConfigSchema,
  mesocyclePlan: MesocyclePlanSchema,
});

export type OnboardingAnswers = z.infer<typeof OnboardingAnswersSchema>;
export type MemberPortalConfig = z.infer<typeof MemberPortalConfigSchema>;
export type MesocyclePlan = z.infer<typeof MesocyclePlanSchema>;
export type OnboardingResult = z.infer<typeof OnboardingResultSchema>;

export const ExerciseSwapSchema = z.object({
  replacementExercise: z.string().trim().min(1).max(100),
  sets: z.number().int().min(1).max(10),
  repRange: z.string().trim().min(1).max(30),
  restSeconds: z.number().int().min(15).max(900),
  targetRpe: z.number().min(1).max(10),
  biomechanicalCue: z.string().trim().min(1).max(300),
  safetyRationale: z.string().trim().min(1).max(500),
});

export type ExerciseSwap = z.infer<typeof ExerciseSwapSchema>;

export const CheckinMessageSchema = z.object({
  subject: z.string().trim().min(1).max(120),
  smsMessage: z.string().trim().min(1).max(500),
  coachActionNote: z.string().trim().min(1).max(500),
});

export type CheckinMessage = z.infer<typeof CheckinMessageSchema>;
