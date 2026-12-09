"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const questions = [
  "Your profile",
  "Primary goal",
  "Training schedule",
];

export default function OnboardingPage() {
  const router = useRouter();
  const params = useParams<{ gymSlug: string }>();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fullName, setFullName] = useState("");
  const [goal, setGoal] = useState("hypertrophy");
  const [daysPerWeek, setDaysPerWeek] = useState("4");
  const [experienceLevel, setExperienceLevel] = useState("beginner");
  const [injuries, setInjuries] = useState("");
  const [availableEquipment, setAvailableEquipment] = useState("");

  async function submit() {
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/ai/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gymSlug: params.gymSlug,
          answers: {
            fullName,
            goal,
            daysPerWeek: Number(daysPerWeek),
            experienceLevel,
            injuries,
            availableEquipment,
          },
        }),
      });

      if (!response.ok) {
        throw new Error("We could not create your plan. Please try again.");
      }

      const data = await response.json();
      router.push(data.redirectTo);
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "We could not create your plan.",
      );
      setSubmitting(false);
    }
  }

  const canContinue =
    step === 0
      ? fullName.trim().length >= 2
      : step === 1
        ? Boolean(goal)
        : Boolean(experienceLevel && availableEquipment.trim());

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-xl items-center px-5 py-8">
      <Card className="w-full border-slate-200 shadow-sm">
        <CardContent className="p-5 sm:p-8">
          <div className="mb-8">
            <div className="mb-3 flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-500">
                60-second setup · {step + 1}/{questions.length}
              </span>
              <span className="text-[var(--brand-primary)]">
                {Math.round(((step + 1) / questions.length) * 100)}%
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[var(--brand-primary)] transition-all"
                style={{ width: `${((step + 1) / questions.length) * 100}%` }}
              />
            </div>
          </div>

          {step === 0 && (
            <div className="space-y-5">
              <div>
                <p className="text-sm font-medium text-[var(--brand-primary)]">
                  Your profile
                </p>
                <h1 className="mt-1 text-2xl font-bold">What should we call you?</h1>
              </div>
              <div className="space-y-2">
                <Label htmlFor="fullName">Full name</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder="Alex Morgan"
                  autoComplete="name"
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <p className="text-sm font-medium text-[var(--brand-primary)]">
                  Primary goal
                </p>
                <h1 className="mt-1 text-2xl font-bold">What are you training for?</h1>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  ["hypertrophy", "Build muscle"],
                  ["fat_loss", "Lose fat"],
                  ["strength", "Get stronger"],
                  ["rehab", "Rehabilitation"],
                  ["endurance", "Improve endurance"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setGoal(value)}
                    className={`rounded-xl border p-4 text-left text-sm font-semibold transition ${
                      goal === value
                        ? "border-[var(--brand-primary)] bg-[color-mix(in_oklch,var(--brand-primary),white_92%)]"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <p className="text-sm font-medium text-[var(--brand-primary)]">
                  Training schedule
                </p>
                <h1 className="mt-1 text-2xl font-bold">Fine-tune your plan</h1>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Days per week</Label>
                  <Select
                    value={daysPerWeek}
                    onValueChange={(value) => value && setDaysPerWeek(value)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[2, 3, 4, 5, 6].map((day) => (
                        <SelectItem key={day} value={String(day)}>
                          {day} days
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Experience</Label>
                  <Select
                    value={experienceLevel}
                    onValueChange={(value) => value && setExperienceLevel(value)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner</SelectItem>
                      <SelectItem value="intermediate">Intermediate</SelectItem>
                      <SelectItem value="advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="equipment">Available equipment</Label>
                <Textarea
                  id="equipment"
                  value={availableEquipment}
                  onChange={(event) => setAvailableEquipment(event.target.value)}
                  placeholder="Barbell, dumbbells, cable machine..."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="injuries">Injuries or limitations</Label>
                <Textarea
                  id="injuries"
                  value={injuries}
                  onChange={(event) => setInjuries(event.target.value)}
                  placeholder="Optional"
                />
              </div>
            </div>
          )}

          {error && (
            <p className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="mt-8 flex justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep((current) => Math.max(0, current - 1))}
              disabled={step === 0 || submitting}
            >
              <ArrowLeft className="size-4" />
              Back
            </Button>
            {step < questions.length - 1 ? (
              <Button
                type="button"
                onClick={() => setStep((current) => current + 1)}
                disabled={!canContinue}
                style={{ backgroundColor: "var(--brand-primary)" }}
              >
                Continue
                <ArrowRight className="size-4" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={submit}
                disabled={!canContinue || submitting}
                style={{ backgroundColor: "var(--brand-primary)" }}
              >
                {submitting ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <Check className="size-4" />
                )}
                Build my plan
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
