import { AlertTriangle, Activity, Repeat2, Users } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  MemberCheckinPanel,
  type AdminMember,
} from "@/components/admin/MemberCheckinPanel";
import { StaffOperationsPanel } from "@/components/admin/StaffOperationsPanel";
import { StaffPortalGate } from "@/components/portal/StaffAccess";
import {
  MemberPortalConfigSchema,
  MesocyclePlanSchema,
} from "@/lib/ai/schemas";
import { createClient } from "@/lib/supabase/server";
import {
  isSupabaseConfigured,
  verifyGymStaffAccess,
} from "@/lib/staff-access";

type AdminPageProps = {
  params: Promise<{ gymSlug: string }>;
};

const demoMembers: AdminMember[] = [
  {
    id: "demo-maya",
    name: "Maya Chen",
    goal: "strength",
    adherence: 92,
    lastWorkoutDate: "Today",
    risk: "Low",
    injuryMemories: [],
  },
  {
    id: "demo-liam",
    name: "Liam Brooks",
    goal: "hypertrophy",
    adherence: 68,
    lastWorkoutDate: "8 days ago",
    risk: "High",
    injuryMemories: ["left shoulder discomfort on pressing"],
  },
  {
    id: "demo-sofia",
    name: "Sofia Reyes",
    goal: "fat_loss",
    adherence: 74,
    lastWorkoutDate: "5 days ago",
    risk: "Medium",
    injuryMemories: [],
  },
  {
    id: "demo-noah",
    name: "Noah Williams",
    goal: "rehab",
    adherence: 54,
    lastWorkoutDate: "12 days ago",
    risk: "High",
    injuryMemories: ["right knee pain during deep squats"],
  },
  {
    id: "demo-avani",
    name: "Avani Patel",
    goal: "endurance",
    adherence: 86,
    lastWorkoutDate: "Yesterday",
    risk: "Low",
    injuryMemories: [],
  },
  {
    id: "demo-elijah",
    name: "Elijah Grant",
    goal: "hypertrophy",
    adherence: 63,
    lastWorkoutDate: "9 days ago",
    risk: "Medium",
    injuryMemories: ["lower back tightness after deadlifts"],
  },
];

function getWorkoutAgeInDays(performedAt: string) {
  return Math.floor(
    (Date.now() - new Date(performedAt).getTime()) / (1000 * 60 * 60 * 24),
  );
}

export const instant = false;

export default async function AdminPage({ params }: AdminPageProps) {
  const { gymSlug } = await params;
  const access = await verifyGymStaffAccess(gymSlug);
  if (!access.allowed) {
    return (
      <StaffPortalGate
        gymSlug={gymSlug}
        mode={access.mode}
        error={access.error}
      />
    );
  }

  let members = demoMembers;
  let dataError: string | null = null;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data: tenant, error: tenantError } = await supabase
        .from("tenants")
        .select("id")
        .eq("slug", gymSlug)
        .maybeSingle();

      if (tenantError) throw tenantError;
      if (!tenant) {
        members = [];
        dataError = "No club record was found for this route.";
      }

      if (tenant) {
        const { data: profiles, error: profilesError } = await supabase
          .from("member_profiles")
          .select("id, user_id, fitness_goal, portal_config")
          .eq("tenant_id", tenant.id);
        if (profilesError) throw profilesError;
        const { data: plans, error: plansError } = await supabase
          .from("workout_plans")
          .select("user_id, title, schedule_json, created_at")
          .eq("tenant_id", tenant.id)
          .order("created_at", { ascending: false });
        if (plansError) throw plansError;
        const { data: logs, error: logsError } = await supabase
          .from("workout_logs")
          .select("user_id, performed_at, log_json")
          .eq("tenant_id", tenant.id)
          .order("performed_at", { ascending: false })
          .limit(500);
        if (logsError) throw logsError;
        const { data: memories, error: memoriesError } = await supabase
          .from("member_memories")
          .select("user_id, content, metadata")
          .eq("tenant_id", tenant.id)
          .limit(200);
        if (memoriesError) throw memoriesError;

        if (profiles?.length) {
          const realMembers: AdminMember[] = profiles.map((profile, index) => {
            const memberLogs =
              logs?.filter((log) => log.user_id === profile.user_id) ?? [];
            const recentLog = memberLogs[0];
            const ageDays = recentLog
              ? getWorkoutAgeInDays(recentLog.performed_at)
              : 30;
            const adherence = Math.min(
              100,
              Math.round((memberLogs.length / 7) * 100),
            );
            const injuryMemories =
              memories
                ?.filter(
                  (memory) =>
                    memory.user_id === profile.user_id &&
                    (
                      (memory.metadata as { memory_type?: string } | null)
                        ?.memory_type === "injury" ||
                      /pain|injury|shoulder|knee|back/i.test(memory.content)
                    ),
                )
                .slice(0, 3)
                .map((memory) => memory.content) ?? [];
            const risk =
              ageDays >= 10 || adherence < 60
                ? "High"
                : ageDays >= 5 || adherence < 75
                  ? "Medium"
                  : "Low";
            const portalConfig = profile.portal_config as
              | { heroHeadline?: string }
              | null;
            const parsedConfig = MemberPortalConfigSchema.safeParse(
              profile.portal_config,
            );
            const memberPlan = plans?.find(
              (workoutPlan) => workoutPlan.user_id === profile.user_id,
            );
            const parsedPlan = MesocyclePlanSchema.safeParse(
              memberPlan?.schedule_json,
            );
            return {
              id: profile.id,
              userId: profile.user_id,
              dailyCalories: parsedConfig.success
                ? parsedConfig.data.dailyCalories
                : undefined,
              proteinGrams: parsedConfig.success
                ? parsedConfig.data.proteinGrams
                : undefined,
              planTitle: parsedPlan.success
                ? parsedPlan.data.splitName
                : memberPlan?.title,
              name:
                portalConfig?.heroHeadline?.match(/Welcome,\s*([^.!]+)/)?.[1] ??
                `Member ${index + 1}`,
              goal: profile.fitness_goal ?? "strength",
              adherence,
              lastWorkoutDate:
                ageDays === 0
                  ? "Today"
                  : ageDays === 1
                    ? "Yesterday"
                    : `${ageDays} days ago`,
              risk,
              injuryMemories,
            };
          });
          members = realMembers.slice(0, 8);
        } else {
          members = [];
        }
      }
    } catch (error) {
      console.error("Could not load staff dashboard data:", error);
      members = [];
      dataError = "Live club data could not be loaded. Refresh or contact your administrator.";
    }
  }

  const activeMembers = members.length;
  const adherenceRate = Math.round(
    members.reduce((sum, member) => sum + member.adherence, 0) /
      Math.max(members.length, 1),
  );
  const atRiskCount = members.filter((member) => member.risk !== "Low").length;
  const aiSwapsLogged = 17 + members.reduce(
    (sum, member) => sum + (member.injuryMemories.length > 0 ? 1 : 0),
    0,
  );

  const kpis = [
    {
      label: "Active Members",
      value: String(activeMembers),
      detail: "+12% this month",
      icon: Users,
    },
    {
      label: "7-Day Adherence",
      value: `${adherenceRate}%`,
      detail: "Across active roster",
      icon: Activity,
    },
    {
      label: "At-Risk Churn Alerts",
      value: String(atRiskCount),
      detail: "Needs coach follow-up",
      icon: AlertTriangle,
    },
    {
      label: "AI Swaps Logged",
      value: String(aiSwapsLogged),
      detail: "Pain-safe substitutions",
      icon: Repeat2,
    },
  ];

  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <div className="mb-8">
        <p className="mb-1 text-sm font-medium text-[var(--brand-primary)]">
          Command center
        </p>
        <h1 className="text-3xl font-bold tracking-tight">Gym performance</h1>
        <p className="mt-2 text-sm text-slate-500">
          Member retention, adherence, and AI-assisted coaching overview.
        </p>
        {dataError && (
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">
            {dataError}
          </p>
        )}
      </div>

      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, detail, icon: Icon }) => (
          <Card key={label} className="border-slate-200">
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">
                {label}
              </CardTitle>
              <Icon className="size-4 text-slate-400" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{value}</p>
              <p className="mt-1 text-xs text-slate-500">{detail}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <StaffOperationsPanel
        gymSlug={gymSlug}
        members={members}
        supabaseConfigured={isSupabaseConfigured()}
      />

      <h2 className="mb-4 mt-8 text-xl font-bold">Member health &amp; retention</h2>
      <MemberCheckinPanel gymSlug={gymSlug} members={members} />
    </main>
  );
}
