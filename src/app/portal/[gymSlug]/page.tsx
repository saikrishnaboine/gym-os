import Link from "next/link";
import { cookies } from "next/headers";
import {
  Activity,
  CalendarDays,
  Flame,
  HeartPulse,
  LineChart,
  Sparkles,
  Trophy,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type {
  MemberPortalConfig,
  MesocyclePlan,
} from "@/lib/ai/schemas";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

type PortalPageProps = {
  params: Promise<{ gymSlug: string }>;
};

export default async function PortalDashboard({ params }: PortalPageProps) {
  const { gymSlug } = await params;
  const cookieStore = await cookies();
  const demoCookie = cookieStore.get("gym-os-onboarding")?.value;

  let portalConfig: MemberPortalConfig | null = null;
  let mesocyclePlan: MesocyclePlan | null = null;
  let memberName = "";

  if (demoCookie) {
    try {
      const demo = JSON.parse(demoCookie) as {
        gymSlug?: string;
        portalConfig?: MemberPortalConfig;
        mesocyclePlan?: MesocyclePlan;
        answers?: { fullName?: string };
      };
      if (demo.gymSlug === gymSlug && demo.portalConfig && demo.mesocyclePlan) {
        portalConfig = demo.portalConfig;
        mesocyclePlan = demo.mesocyclePlan;
        memberName = demo.answers?.fullName || "";
      }
    } catch {
      // Ignore malformed or expired demo data.
    }
  }

  if (
    !portalConfig &&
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
          const { data: profile } = await supabase
            .from("member_profiles")
            .select("portal_config")
            .eq("tenant_id", tenant.id)
            .eq("user_id", user.id)
            .maybeSingle();

          if (profile?.portal_config && Object.keys(profile.portal_config).length) {
            portalConfig = profile.portal_config as MemberPortalConfig;

            const { data: plan } = await supabase
              .from("workout_plans")
              .select("title, schedule_json")
              .eq("tenant_id", tenant.id)
              .eq("user_id", user.id)
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle();

            if (plan?.schedule_json) {
              mesocyclePlan = plan.schedule_json as MesocyclePlan;
            }
          }
        }
      }
    } catch {
      // Recruiter demo mode remains available without Supabase.
    }
  }

  if (!portalConfig || !mesocyclePlan) {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-3xl items-center px-6 py-12">
        <Card className="w-full overflow-hidden border-slate-200 shadow-sm">
          <CardContent className="flex flex-col items-center px-6 py-12 text-center sm:px-12">
            <div
              className="mb-6 flex size-14 items-center justify-center rounded-2xl text-white"
              style={{ backgroundColor: "var(--brand-primary)" }}
            >
              <Sparkles className="size-7" />
            </div>
            <Badge variant="secondary" className="mb-4">
              Personalized setup
            </Badge>
            <h1 className="max-w-xl text-3xl font-bold tracking-tight sm:text-4xl">
              Build a training plan that fits your goals.
            </h1>
            <p className="mt-4 max-w-lg text-base leading-7 text-slate-500">
              Answer a few quick questions and AI will configure your dashboard,
              macro targets, and weekly split.
            </p>
            <Link
              href={`/portal/${gymSlug}/onboarding`}
              className={buttonVariants({
                size: "lg",
                className: "mt-8 h-12 rounded-full px-7",
              })}
              style={{ backgroundColor: "var(--brand-primary)" }}
            >
              Start 60-Second AI Onboarding
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  const firstWorkout = mesocyclePlan.weeklyDays[0];

  const widgetCards = {
    TodayWorkoutCard: (
      <Card key="TodayWorkoutCard" className="border-slate-200 lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="size-5 text-[var(--brand-primary)]" />
            Today&apos;s workout
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-slate-200 p-5">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <p className="font-semibold">{firstWorkout.title}</p>
                <p className="mt-1 text-sm text-slate-500">
                  {firstWorkout.exercises.length} exercises · {firstWorkout.focusArea}
                </p>
              </div>
              <Badge variant="secondary">Next</Badge>
            </div>
            <Progress value={25} className="h-2" />
          </div>
        </CardContent>
      </Card>
    ),
    MacroRingCard: (
      <Card key="MacroRingCard" className="border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Flame className="size-5 text-[var(--brand-primary)]" />
            Daily macros
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-2 text-center">
          {[
            ["Protein", portalConfig.proteinGrams, "g"],
            ["Carbs", portalConfig.carbsGrams, "g"],
            ["Fat", portalConfig.fatsGrams, "g"],
          ].map(([label, value, unit]) => (
            <div key={String(label)} className="rounded-lg bg-slate-50 p-3">
              <p className="text-lg font-bold">{value}{unit}</p>
              <p className="mt-1 text-xs text-slate-500">{label}</p>
            </div>
          ))}
          <p className="col-span-3 mt-2 text-sm text-slate-500">
            {portalConfig.dailyCalories.toLocaleString()} kcal target
          </p>
        </CardContent>
      </Card>
    ),
    ConsistencyHeatmap: (
      <Card key="ConsistencyHeatmap" className="border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="size-5 text-[var(--brand-primary)]" />
            Consistency
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 21 }, (_, index) => (
              <div
                key={index}
                className="aspect-square rounded-sm"
                style={{
                  backgroundColor:
                    index % 4 === 0
                      ? "var(--brand-primary)"
                      : index % 3 === 0
                        ? "color-mix(in oklch, var(--brand-primary), white 55%)"
                        : "#e2e8f0",
                }}
              />
            ))}
          </div>
        </CardContent>
      </Card>
    ),
    StrengthProgressionChart: (
      <Card key="StrengthProgressionChart" className="border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LineChart className="size-5 text-[var(--brand-primary)]" />
            Strength progression
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex h-28 items-end gap-3">
            {[45, 52, 58, 64, 72].map((height, index) => (
              <div
                key={height}
                className="flex-1 rounded-t-md"
                style={{
                  height: `${height}%`,
                  backgroundColor:
                    index === 4
                      ? "var(--brand-primary)"
                      : "color-mix(in oklch, var(--brand-primary), white 65%)",
                }}
              />
            ))}
          </div>
        </CardContent>
      </Card>
    ),
    RecoveryReadinessCard: (
      <Card key="RecoveryReadinessCard" className="border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HeartPulse className="size-5 text-[var(--brand-primary)]" />
            Recovery readiness
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-bold">Ready</p>
          <p className="mt-2 text-sm text-slate-500">
            Controlled volume recommended today.
          </p>
        </CardContent>
      </Card>
    ),
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-1 text-sm font-medium text-slate-500">
            {memberName ? `Welcome, ${memberName}` : "Your dashboard"}
          </p>
          <h1 className="max-w-2xl text-3xl font-bold tracking-tight">
            {portalConfig.heroHeadline}
          </h1>
        </div>
        <Badge className="w-fit border-0 bg-[var(--brand-primary)] text-white">
          {portalConfig.focusBadge}
        </Badge>
      </div>

      <p className="mb-6 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
        <strong className="text-slate-900">Coach note:</strong>{" "}
        {portalConfig.coachNote}
      </p>

      <section className="grid gap-4 md:grid-cols-2">
        {portalConfig.activeWidgets.map((widget) => widgetCards[widget])}
      </section>

      <section className="mt-6">
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="size-5 text-[var(--brand-primary)]" />
              {mesocyclePlan.splitName}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {mesocyclePlan.weeklyDays.map((day, dayIndex) => (
              <Link
                key={day.dayNumber}
                href={`/portal/${gymSlug}/workout/${dayIndex}`}
                className="block rounded-xl border border-slate-200 p-4 transition-colors hover:border-[var(--brand-primary)]/50"
              >
                <div className="mb-3 flex items-center justify-between">
                  <p className="font-semibold">
                    Day {day.dayNumber}: {day.title}
                  </p>
                  <Badge variant="secondary">{day.focusArea}</Badge>
                </div>
                <div className="space-y-2">
                  {day.exercises.map((exercise) => (
                    <div
                      key={`${day.dayNumber}-${exercise.name}`}
                      className="rounded-lg bg-slate-50 p-3"
                    >
                      <p className="text-sm font-medium">{exercise.name}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {exercise.sets} sets · {exercise.repRange} reps ·{" "}
                        {exercise.restSeconds}s rest · RPE {exercise.targetRpe}
                      </p>
                    </div>
                  ))}
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
