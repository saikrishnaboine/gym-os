export type LoggedSet = {
  weightKg: number;
  reps: number;
  rpe: number;
  completed: boolean;
};

export type AutoRegulationInput = {
  exerciseName: string;
  targetRepRange: string;
  sets: LoggedSet[];
  painFlagged: boolean;
  loadKg?: number;
};

export type AutoRegulationResult = {
  exerciseName: string;
  action: "increase" | "maintain" | "deload" | "substitute";
  nextWeightKg: number;
  nextRepMin: number;
  nextRepMax: number;
  message: string;
};

function parseRepRange(repRange: string) {
  const match = repRange.match(/(\d+)\s*(?:-|–|to)\s*(\d+)/);
  if (match) {
    return {
      min: Number(match[1]),
      max: Number(match[2]),
    };
  }

  const fixed = Number(repRange.match(/\d+/)?.[0] || 8);
  return { min: fixed, max: fixed };
}

function isIsolationOrAccessory(exerciseName: string) {
  const name = exerciseName.toLowerCase();
  return (
    name.includes("curl") ||
    name.includes("extension") ||
    name.includes("raise") ||
    name.includes("fly") ||
    name.includes("lateral") ||
    name.includes("pushdown") ||
    name.includes("cable") ||
    name.includes("dumbbell") ||
    name.includes("lunge") ||
    name.includes("row")
  );
}

export function autoregulate(
  input: AutoRegulationInput,
): AutoRegulationResult {
  const { min: nextRepMin, max: nextRepMax } = parseRepRange(
    input.targetRepRange,
  );
  const completedSets = input.sets.filter((set) => set.completed);
  const currentLoad =
    input.loadKg ??
    completedSets.reduce((highest, set) => Math.max(highest, set.weightKg), 0);

  if (input.painFlagged) {
    return {
      exerciseName: input.exerciseName,
      action: "substitute",
      nextWeightKg: 0,
      nextRepMin,
      nextRepMax,
      message:
        "Biomechanical substitution recommended: reduce pain and replace this movement.",
    };
  }

  const highFatigue = completedSets.some(
    (set) => set.rpe >= 9.5 || set.reps < nextRepMin,
  );
  if (highFatigue) {
    const shouldDeload =
      completedSets.some((set) => set.rpe >= 9.5) &&
      completedSets.every((set) => set.reps < nextRepMin);
    const nextWeightKg = shouldDeload
      ? Math.max(0, Math.round(currentLoad * 0.95 * 20) / 20)
      : Math.round(currentLoad * 20) / 20;

    return {
      exerciseName: input.exerciseName,
      action: shouldDeload ? "deload" : "maintain",
      nextWeightKg,
      nextRepMin,
      nextRepMax,
      message: shouldDeload
        ? "Apply a 5% fatigue deload next session."
        : "Maintain load and improve reps before progressing.",
    };
  }

  const allHitTopRange =
    completedSets.length > 0 &&
    completedSets.every(
      (set) => set.reps >= nextRepMax && set.rpe <= 8,
    );
  if (allHitTopRange) {
    const increment = isIsolationOrAccessory(input.exerciseName) ? 1.25 : 2.5;
    const nextWeightKg =
      Math.round((currentLoad + increment) * 20) / 20;
    return {
      exerciseName: input.exerciseName,
      action: "increase",
      nextWeightKg,
      nextRepMin,
      nextRepMax,
      message: `Add ${increment.toFixed(2)} kg next session.`,
    };
  }

  return {
    exerciseName: input.exerciseName,
    action: "maintain",
    nextWeightKg: Math.round(currentLoad * 20) / 20,
    nextRepMin,
    nextRepMax,
    message: "Maintain load and work toward the top of the rep range.",
  };
}
