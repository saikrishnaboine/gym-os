"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Flame, LoaderCircle, Pause, Play, RotateCcw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { MesocyclePlan } from "@/lib/ai/schemas";
import type { AutoRegulationResult } from "@/lib/workout-engine/autoregulate";

type WorkoutPlayerProps = {
  gymSlug: string;
  dayIndex: number;
  plan: MesocyclePlan;
  initialSwaps?: Record<string, ReplacementExercise>;
};

type ReplacementExercise = {
  name: string;
  sets: number;
  repRange: string;
  restSeconds: number;
  targetRpe: number;
  biomechanicalCue: string;
  safetyRationale: string;
};

type SetState = {
  weightKg: number;
  reps: number;
  rpe: number;
  completed: boolean;
};

export function WorkoutPlayer({
  gymSlug,
  dayIndex,
  plan,
  initialSwaps = {},
}: WorkoutPlayerProps) {
  const router = useRouter();
  const day = plan.weeklyDays[dayIndex];
  const [painFlags, setPainFlags] = useState<Record<number, boolean>>({});
  const [setStates, setSetStates] = useState<Record<string, SetState[]>>({});
  const [notes, setNotes] = useState("");
  const [restSeconds, setRestSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [targets, setTargets] = useState<AutoRegulationResult[]>([]);
  const [saved, setSaved] = useState(false);
  const [swappedExercises, setSwappedExercises] =
    useState<Record<string, ReplacementExercise>>(initialSwaps);
  const [painDescriptions, setPainDescriptions] = useState<
    Record<number, string>
  >({});
  const [swapping, setSwapping] = useState<Record<number, boolean>>({});
  const [swapErrors, setSwapErrors] = useState<Record<number, string>>({});

  function effectiveExercise(exerciseIndex: number) {
    const exercise = day.exercises[exerciseIndex];
    const swap = swappedExercises[exercise.name];
    if (!swap) return exercise;
    return {
      name: swap.name,
      sets: swap.sets,
      repRange: swap.repRange,
      restSeconds: swap.restSeconds,
      targetRpe: swap.targetRpe,
      biomechanicalCue: swap.biomechanicalCue,
    };
  }

  useEffect(() => {
    if (!timerRunning || restSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setRestSeconds((seconds) => {
        if (seconds <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return seconds - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timerRunning, restSeconds]);

  function keyFor(exerciseIndex: number) {
    return `${exerciseIndex}`;
  }

  function ensureSets(exerciseIndex: number, setCount: number) {
    const key = keyFor(exerciseIndex);
    const existing = setStates[key];
    if (existing) return existing;
    return Array.from({ length: setCount }, () => ({
      weightKg: 20,
      reps: 8,
      rpe: 7,
      completed: false,
    }));
  }

  function updateSet(
    exerciseIndex: number,
    setIndex: number,
    patch: Partial<SetState>,
  ) {
    const key = keyFor(exerciseIndex);
    setSetStates((current) => {
      const sets = ensureSets(exerciseIndex, day.exercises[exerciseIndex].sets);
      const next = [...sets];
      next[setIndex] = { ...next[setIndex], ...patch };
      return { ...current, [key]: next };
    });
  }

  const livePreview = day.exercises
    .map((exercise, exerciseIndex) => {
        const effective = effectiveExercise(exerciseIndex);
        const previewExercise = effective.name;
        const sets = setStates[keyFor(exerciseIndex)] ??
          ensureSets(exerciseIndex, effective.sets);
        const completed = sets.filter((set) => set.completed);
        if (completed.length === 0) return null;

        const topRange = Number(effective.repRange.match(/\d+/g)?.slice(-1)[0] || 8);
        const minRange = Number(effective.repRange.match(/\d+/)?.[0] || 8);
        const pain = painFlags[exerciseIndex] || false;
        if (pain) {
          return {
            exerciseName: previewExercise,
            action: "substitute" as const,
            nextWeightKg: 0,
            nextRepMin: minRange,
            nextRepMax: topRange,
            message: "Biomechanical substitution recommended.",
          };
        }
        const maxLoad = completed.reduce(
          (highest, set) => Math.max(highest, set.weightKg),
          0,
        );
        const highFatigue = completed.some(
          (set) => set.rpe >= 9.5 || set.reps < minRange,
        );
        if (highFatigue) {
          const allBelow = completed.every((set) => set.reps < minRange);
          const deload = allBelow && completed.some((set) => set.rpe >= 9.5);
          return {
            exerciseName: previewExercise,
            action: deload ? ("deload" as const) : ("maintain" as const),
            nextWeightKg: deload
              ? Math.round(maxLoad * 0.95 * 20) / 20
              : maxLoad,
            nextRepMin: minRange,
            nextRepMax: topRange,
            message: deload
              ? "Apply a 5% fatigue deload next session."
              : "Maintain load and improve reps.",
          };
        }
        const increase =
          completed.every((set) => set.reps >= topRange && set.rpe <= 8);
        if (increase) {
          const increment =
            /curl|extension|raise|fly|lateral|pushdown|cable|dumbbell|lunge|row/i.test(
            previewExercise,
            )
              ? 1.25
              : 2.5;
          return {
            exerciseName: previewExercise,
            action: "increase" as const,
            nextWeightKg: Math.round((maxLoad + increment) * 20) / 20,
            nextRepMin: minRange,
            nextRepMax: topRange,
            message: `Add ${increment.toFixed(2)} kg next session.`,
          };
        }
        return {
          exerciseName: previewExercise,
          action: "maintain" as const,
          nextWeightKg: maxLoad,
          nextRepMin: minRange,
          nextRepMax: topRange,
          message: "Maintain load and work toward the top of the range.",
        };
      })
    .filter((target): target is AutoRegulationResult => target !== null);

  async function swapExercise(exerciseIndex: number) {
      const original = day.exercises[exerciseIndex];
      const painDescription =
        painDescriptions[exerciseIndex]?.trim() ||
        `Pain or discomfort with ${original.name}`;
      setSwapping((current) => ({ ...current, [exerciseIndex]: true }));
      setSwapErrors((current) => ({ ...current, [exerciseIndex]: "" }));
      try {
        const response = await fetch("/api/ai/swap-exercise", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            exerciseName: original.name,
            focusArea: day.focusArea,
            painDescription,
            availableEquipment: "",
            gymSlug,
            dayIndex,
          }),
        });
        if (!response.ok) throw new Error("Could not generate a safe swap");
        const data = await response.json();
        setSwappedExercises((current) => ({
          ...current,
          [original.name]: {
            name: data.replacementExercise,
            sets: data.sets,
            repRange: data.repRange,
            restSeconds: data.restSeconds,
            targetRpe: data.targetRpe,
            biomechanicalCue: data.biomechanicalCue,
            safetyRationale: data.safetyRationale,
          },
        }));
        setPainFlags((flags) => ({ ...flags, [exerciseIndex]: true }));
      } catch (error) {
        setSwapErrors((current) => ({
          ...current,
          [exerciseIndex]:
            error instanceof Error ? error.message : "Could not swap exercise",
        }));
      } finally {
        setSwapping((current) => ({ ...current, [exerciseIndex]: false }));
      }
  }

  async function saveWorkout() {
    setSaving(true);
    setSaved(false);
    try {
      const exercises = day.exercises.map((exercise, exerciseIndex) => {
        const effective = effectiveExercise(exerciseIndex);
        return {
          name: effective.name,
          targetRepRange: effective.repRange,
          painFlagged: painFlags[exerciseIndex] || false,
          sets:
            setStates[keyFor(exerciseIndex)] ??
            ensureSets(exerciseIndex, effective.sets),
        };
      });
      const response = await fetch("/api/workouts/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gymSlug,
          dayIndex,
          exercises,
          notes,
        }),
      });
      if (!response.ok) throw new Error("Could not save workout");
      const data = await response.json();
      setTargets(data.targets);
      setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <Button
        variant="ghost"
        className="mb-4 -ml-3"
        onClick={() => {
          router.push(`/portal/${gymSlug}`);
        }}
      >
        <ArrowLeft className="size-4" />
        Dashboard
      </Button>

      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[var(--brand-primary)]">
            Day {day.dayNumber}
          </p>
          <h1 className="mt-1 text-3xl font-bold">{day.title}</h1>
          <p className="mt-1 text-sm text-slate-500">{day.focusArea}</p>
        </div>
        <Card className="shrink-0 border-slate-200">
          <CardContent className="flex items-center gap-2 p-3">
            <Flame className="size-4 text-[var(--brand-primary)]" />
            <span className="font-mono text-lg font-bold tabular-nums">
              {Math.floor(restSeconds / 60)}:
              {String(restSeconds % 60).padStart(2, "0")}
            </span>
          </CardContent>
        </Card>
      </div>

      <div className="mb-5 flex gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setRestSeconds(day.exercises[0]?.restSeconds || 90);
            setTimerRunning(true);
          }}
          disabled={timerRunning}
        >
          <Play className="size-4" />
          Start rest
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => setTimerRunning((running) => !running)}
          disabled={restSeconds === 0}
        >
          {timerRunning ? <Pause className="size-4" /> : <Play className="size-4" />}
          {timerRunning ? "Pause" : "Resume"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setRestSeconds(0);
            setTimerRunning(false);
          }}
        >
          <RotateCcw className="size-4" />
          Reset
        </Button>
      </div>

      <div className="space-y-4">
        {day.exercises.map((exercise, exerciseIndex) => {
          const effective = effectiveExercise(exerciseIndex);
          const existingSwap = swappedExercises[exercise.name];
          const sets = setStates[keyFor(exerciseIndex)] ??
            ensureSets(exerciseIndex, effective.sets);
          return (
            <Card key={exercise.name} className="border-slate-200">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle>{effective.name}</CardTitle>
                    <p className="mt-1 text-sm text-slate-500">
                      {effective.sets} × {effective.repRange} · RPE target {effective.targetRpe}
                    </p>
                  </div>
                  <Badge variant="secondary">{effective.restSeconds}s rest</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <label className="mb-4 flex items-center gap-2 text-sm font-medium text-red-700">
                  <input
                    type="checkbox"
                    checked={painFlags[exerciseIndex] || false}
                    onChange={(event) =>
                      setPainFlags((flags) => ({
                        ...flags,
                        [exerciseIndex]: event.target.checked,
                      }))
                    }
                    className="size-4 accent-red-600"
                  />
                  Flag joint pain / request swap
                </label>

                {painFlags[exerciseIndex] && (
                  <div className="mb-4 space-y-2 rounded-lg border border-red-200 bg-red-50/40 p-3">
                    <Label htmlFor={`pain-${exerciseIndex}`}>
                      What does it feel like?
                    </Label>
                    <Textarea
                      id={`pain-${exerciseIndex}`}
                      value={painDescriptions[exerciseIndex] || ""}
                      onChange={(event) =>
                        setPainDescriptions((current) => ({
                          ...current,
                          [exerciseIndex]: event.target.value,
                        }))
                      }
                      placeholder="e.g. sharp front shoulder pain on bench press"
                      className="bg-white"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={swapping[exerciseIndex]}
                      onClick={() => swapExercise(exerciseIndex)}
                      className="w-full border-red-200 text-red-700"
                    >
                      {swapping[exerciseIndex] ? (
                        <LoaderCircle className="size-4 animate-spin" />
                      ) : null}
                      Swap Exercise with AI
                    </Button>
                    {swapErrors[exerciseIndex] && (
                      <p className="text-xs text-red-700">
                        {swapErrors[exerciseIndex]}
                      </p>
                    )}
                    {existingSwap && (
                      <div className="rounded-lg bg-white p-3">
                        <Badge className="mb-2 bg-green-100 text-green-800">
                          Joint-friendly swap
                        </Badge>
                        <p className="text-sm font-semibold">
                          {existingSwap.name}
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          {existingSwap.safetyRationale}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2">
                  {sets.map((set, setIndex) => (
                    <div
                      key={setIndex}
                      className="grid grid-cols-[28px_1fr_1fr_84px] items-end gap-2 rounded-lg border border-slate-200 p-2"
                    >
                      <label className="flex h-9 items-center justify-center">
                        <input
                          type="checkbox"
                          checked={set.completed}
                          onChange={(event) => {
                            updateSet(exerciseIndex, setIndex, {
                              completed: event.target.checked,
                            });
                            if (event.target.checked) {
                              setRestSeconds(effective.restSeconds);
                              setTimerRunning(true);
                            }
                          }}
                          className="size-5 accent-[var(--brand-primary)]"
                        />
                      </label>
                      <div>
                        <Label className="mb-1 text-xs">kg</Label>
                        <Input
                          type="number"
                          min="0"
                          max="500"
                          step="1.25"
                          value={set.weightKg}
                          onChange={(event) =>
                            updateSet(exerciseIndex, setIndex, {
                              weightKg: Number(event.target.value),
                            })
                          }
                        />
                      </div>
                      <div>
                        <Label className="mb-1 text-xs">reps</Label>
                        <Input
                          type="number"
                          min="0"
                          max="100"
                          value={set.reps}
                          onChange={(event) =>
                            updateSet(exerciseIndex, setIndex, {
                              reps: Number(event.target.value),
                            })
                          }
                        />
                      </div>
                      <div>
                        <Label className="mb-1 text-xs">RPE</Label>
                        <select
                          value={set.rpe}
                          onChange={(event) =>
                            updateSet(exerciseIndex, setIndex, {
                              rpe: Number(event.target.value),
                            })
                          }
                          className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                        >
                          {[6, 7, 8, 8.5, 9, 9.5, 10].map((rpe) => (
                            <option key={rpe} value={rpe}>
                              {rpe}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {(livePreview.length > 0 || targets.length > 0) && (
        <Card className="mt-5 border-[var(--brand-primary)]/30">
          <CardHeader>
            <CardTitle>Next-week target</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(targets.length > 0 ? targets : livePreview).map((target) => (
              <div
                key={target.exerciseName}
                className="rounded-lg bg-slate-50 p-3 text-sm"
              >
                <p className="font-semibold">{target.exerciseName}</p>
                <p className="mt-1 text-slate-600">
                  {target.action === "substitute"
                    ? target.message
                    : `${target.nextWeightKg} kg · ${target.nextRepMin}-${target.nextRepMax} reps · ${target.message}`}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="mt-5 space-y-2">
        <Label htmlFor="workout-notes">Workout notes</Label>
        <Textarea
          id="workout-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Optional training notes"
        />
      </div>

      <Button
        type="button"
        onClick={saveWorkout}
        disabled={saving}
        className="mt-5 h-12 w-full"
        style={{ backgroundColor: "var(--brand-primary)" }}
      >
        {saving ? (
          <LoaderCircle className="size-4 animate-spin" />
        ) : (
          <Check className="size-4" />
        )}
        {saved ? "Workout saved" : "Save workout"}
      </Button>
    </main>
  );
}
