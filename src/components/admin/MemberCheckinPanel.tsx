"use client";

import { useState } from "react";
import { Check, Copy, LoaderCircle, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type AdminMember = {
  id: string;
  userId?: string;
  name: string;
  dailyCalories?: number;
  proteinGrams?: number;
  planTitle?: string;
  goal: string;
  adherence: number;
  lastWorkoutDate: string;
  risk: "High" | "Medium" | "Low";
  injuryMemories: string[];
};

type MemberCheckinPanelProps = {
  gymSlug: string;
  members: AdminMember[];
};

export function MemberCheckinPanel({
  gymSlug,
  members,
}: MemberCheckinPanelProps) {
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{
    subject: string;
    smsMessage: string;
    coachActionNote: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const atRisk = members.filter((member) => member.risk !== "Low");
  const selected =
    atRisk.find((member) => member.id === selectedMemberId) ?? atRisk[0];

  async function draftCheckin(member: AdminMember) {
    setSelectedMemberId(member.id);
    setDraft(null);
    setLoading(true);
    setCopied(false);
    try {
      const response = await fetch("/api/ai/owner-checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gymSlug,
          memberName: member.name,
          goal: member.goal,
          lastWorkoutDate: member.lastWorkoutDate,
          injuryMemories: member.injuryMemories,
        }),
      });
      if (!response.ok) throw new Error("Could not draft the check-in");
      const data = await response.json();
      setDraft({
        subject: data.subject,
        smsMessage: data.smsMessage,
        coachActionNote: data.coachActionNote,
      });
    } finally {
      setLoading(false);
    }
  }

  async function copyMessage() {
    if (!draft) return;
    await navigator.clipboard.writeText(
      `${draft.subject}\n\n${draft.smsMessage}`,
    );
    setCopied(true);
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle>Member roster & churn risk</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="pb-3 font-medium">Member</th>
                  <th className="pb-3 font-medium">Goal</th>
                  <th className="pb-3 font-medium">Adherence</th>
                  <th className="pb-3 font-medium">Last workout</th>
                  <th className="pb-3 font-medium">Risk</th>
                  <th className="pb-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => (
                  <tr
                    key={member.id}
                    className="border-b border-slate-100 last:border-0"
                  >
                    <td className="py-4">
                      <div className="font-semibold">{member.name}</div>
                      {member.injuryMemories.length > 0 && (
                        <p className="mt-1 max-w-48 truncate text-xs text-red-600">
                          {member.injuryMemories[0]}
                        </p>
                      )}
                    </td>
                    <td className="py-4 text-slate-600">{member.goal}</td>
                    <td className="py-4">
                      <span className="font-semibold">{member.adherence}%</span>
                    </td>
                    <td className="py-4 text-slate-600">
                      {member.lastWorkoutDate}
                    </td>
                    <td className="py-4">
                      <Badge
                        className={
                          member.risk === "High"
                            ? "border-0 bg-red-100 text-red-700"
                            : member.risk === "Medium"
                              ? "border-0 bg-amber-100 text-amber-800"
                              : "border-0 bg-green-100 text-green-700"
                        }
                      >
                        {member.risk}
                      </Badge>
                    </td>
                    <td className="py-4 text-right">
                      {member.risk !== "Low" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => draftCheckin(member)}
                        >
                          <Sparkles className="size-4" />
                          Draft check-in
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-400">On track</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="h-fit border-slate-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="size-5 text-[var(--brand-primary)]" />
            AI retention check-in
          </CardTitle>
        </CardHeader>
        <CardContent>
          {selected ? (
            <>
              <p className="mb-4 text-sm text-slate-500">
                Drafting for <strong className="text-slate-900">{selected.name}</strong>
              </p>
              {!draft && (
                <Button
                  type="button"
                  className="w-full"
                  style={{ backgroundColor: "var(--brand-primary)" }}
                  disabled={loading}
                  onClick={() => draftCheckin(selected)}
                >
                  {loading ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : (
                    <Sparkles className="size-4" />
                  )}
                  Draft AI check-in
                </Button>
              )}
              {draft && (
                <div className="space-y-4">
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="mb-1 text-xs font-semibold uppercase text-slate-500">
                      Subject
                    </p>
                    <p className="text-sm font-semibold">{draft.subject}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <p className="mb-1 text-xs font-semibold uppercase text-slate-500">
                      SMS
                    </p>
                    <p className="text-sm leading-6">{draft.smsMessage}</p>
                  </div>
                  <div className="rounded-lg border border-blue-100 bg-blue-50 p-3">
                    <p className="mb-1 text-xs font-semibold uppercase text-blue-700">
                      Coach action
                    </p>
                    <p className="text-sm text-blue-900">
                      {draft.coachActionNote}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={copyMessage}
                  >
                    {copied ? (
                      <Check className="size-4" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                    {copied ? "Copied" : "Copy message"}
                  </Button>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-500">
              No at-risk members require a check-in.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
