"use client";

import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  MessageCircle,
  Send,
  Sparkles,
  Users,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AdminMember } from "@/components/admin/MemberCheckinPanel";
import { demoPortalConfig } from "@/lib/demo-data";

type CoachMessage = {
  id: string;
  memberId: string;
  senderRole: "member" | "coach" | "owner";
  body: string;
  sentAt: string;
};

const demoInbox: CoachMessage[] = [
  {
    id: "demo-message-1",
    memberId: "demo-maya",
    senderRole: "member",
    body: "Could you check my squat depth next session? My right hip feels a little tight.",
    sentAt: "Today · 9:18 AM",
  },
  {
    id: "demo-message-2",
    memberId: "demo-maya",
    senderRole: "coach",
    body: "Absolutely. Keep today's range comfortable and we'll take a look together.",
    sentAt: "Today · 9:32 AM",
  },
];

const storageKey = (gymSlug: string) => `axon-fit:${gymSlug}:member-data`;
const initialRenewals = [
  { id: "renewal-1", name: "Maya Chen", plan: "Performance · annual", date: "Renews in 5 days" },
  { id: "renewal-2", name: "Noah Williams", plan: "Strength · monthly", date: "Renews in 8 days" },
  { id: "renewal-3", name: "Sofia Reyes", plan: "Athletic · quarterly", date: "Renews in 12 days" },
];

function readLocalMessages(gymSlug: string) {
  try {
    const raw = window.localStorage.getItem(storageKey(gymSlug));
    if (!raw) return demoInbox;
    const saved = JSON.parse(raw) as { messages?: CoachMessage[] };
    return Array.isArray(saved.messages) ? saved.messages : demoInbox;
  } catch {
    return demoInbox;
  }
}

function saveLocalMessages(gymSlug: string, messages: CoachMessage[]) {
  const key = storageKey(gymSlug);
  let saved: Record<string, unknown> = {};
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        saved = parsed as Record<string, unknown>;
      }
    }
    window.localStorage.setItem(key, JSON.stringify({ ...saved, messages }));
    return null;
  } catch {
    return "Could not save your reply in this browser.";
  }
}

export function StaffOperationsPanel({
  gymSlug,
  members,
  supabaseConfigured,
}: {
  gymSlug: string;
  members: AdminMember[];
  supabaseConfigured: boolean;
}) {
  const [messages, setMessages] = useState<CoachMessage[]>(demoInbox);
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [reply, setReply] = useState("");
  const [messageError, setMessageError] = useState("");
  const [loadingMessages, setLoadingMessages] = useState(supabaseConfigured);
  const [careDrafts, setCareDrafts] = useState<Record<string, string>>({});
  const [careLoading, setCareLoading] = useState<string | null>(null);
  const renewals = initialRenewals;
  const [renewalStatus, setRenewalStatus] = useState("");
  const [editMember, setEditMember] = useState<AdminMember | null>(null);
  const [calories, setCalories] = useState(demoPortalConfig.dailyCalories);
  const [protein, setProtein] = useState(demoPortalConfig.proteinGrams);
  const [planTitle, setPlanTitle] = useState("Adaptive Strength · 3 days");
  const [saveStatus, setSaveStatus] = useState("");
  const [savingPlan, setSavingPlan] = useState(false);

  useEffect(() => {
    if (supabaseConfigured) {
      const controller = new AbortController();
      void fetch(`/api/portal/messages?gymSlug=${encodeURIComponent(gymSlug)}`, {
        signal: controller.signal,
      })
        .then(async (response) => {
          const result = (await response.json()) as {
            messages?: CoachMessage[];
            error?: string;
          };
          if (!response.ok) throw new Error(result.error || "Could not load coach inbox.");
          const loaded = result.messages ?? [];
          setMessages(loaded);
          setSelectedMemberId(loaded[0]?.memberId ?? "");
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          setMessageError(error instanceof Error ? error.message : "Could not load coach inbox.");
        })
        .finally(() => setLoadingMessages(false));
      return () => controller.abort();
    }

    const sync = () => {
      const loaded = readLocalMessages(gymSlug);
      setMessages(loaded);
      setSelectedMemberId((current) => current || loaded[0]?.memberId || "");
    };
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [gymSlug, supabaseConfigured]);

  const threads = useMemo(() => {
    const ids = [...new Set(messages.map((message) => message.memberId))];
    return ids.map((id) => {
      const member = members.find((item) => item.userId === id || item.id === id);
      const threadMessages = messages.filter((message) => message.memberId === id);
      return {
        id,
        name: member?.name ?? (id === "demo-maya" ? "Maya Chen" : `Member ${id.slice(0, 7)}`),
        messages: threadMessages,
        latest: threadMessages.at(-1),
      };
    });
  }, [members, messages]);
  const selectedThread =
    threads.find((thread) => thread.id === selectedMemberId) ?? threads[0];
  const careMembers = members.filter((member) => member.risk !== "Low").slice(0, 3);

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = reply.trim();
    if (!body || !selectedThread) return;
    setMessageError("");

    if (supabaseConfigured) {
      try {
        const response = await fetch("/api/portal/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gymSlug,
            memberUserId: selectedThread.id,
            body,
          }),
        });
        const result = (await response.json()) as {
          message?: CoachMessage;
          error?: string;
        };
        if (!response.ok || !result.message) {
          throw new Error(result.error || "Could not send this reply.");
        }
        setMessages((current) => [...current, result.message!]);
      } catch (error) {
        setMessageError(error instanceof Error ? error.message : "Could not send this reply.");
        return;
      }
    } else {
      const newMessage: CoachMessage = {
        id: `coach-${Date.now()}`,
        memberId: selectedThread.id,
        senderRole: "coach",
        body,
        sentAt: new Date().toLocaleString(),
      };
      const next = [...messages, newMessage];
      const error = saveLocalMessages(gymSlug, next);
      if (error) setMessageError(error);
      setMessages(next);
    }
    setReply("");
  }

  async function draftCareCheckin(member: AdminMember) {
    setCareLoading(member.id);
    setMessageError("");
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
      const result = (await response.json()) as {
        smsMessage?: string;
        error?: string;
      };
      if (!response.ok) throw new Error(result.error || "Could not draft a check-in.");
      setCareDrafts((current) => ({
        ...current,
        [member.id]: result.smsMessage || "A check-in draft is ready.",
      }));
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : "Could not draft a check-in.");
    } finally {
      setCareLoading(null);
    }
  }

  async function draftRenewalReminder(memberName: string) {
    const reminder = `Hi ${memberName}, your club membership is coming up for renewal. Reply here and we can help you choose the right next block.`;
    try {
      await navigator.clipboard.writeText(reminder);
      setRenewalStatus(`Reminder for ${memberName} copied. Send it through your club's messaging channel.`);
    } catch {
      setRenewalStatus(`Reminder drafted for ${memberName}; clipboard permission was denied.`);
    }
  }

  async function savePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editMember) return;
    setSavingPlan(true);
    setSaveStatus("");
    if (supabaseConfigured && editMember.id.includes("-") && editMember.userId) {
      try {
        const response = await fetch("/api/portal/coach-plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gymSlug,
            profileId: editMember.id,
            dailyCalories: calories,
            proteinGrams: protein,
            planTitle,
          }),
        });
        const result = (await response.json()) as { error?: string };
        if (!response.ok) throw new Error(result.error || "Could not save this plan.");
      } catch (error) {
        setSaveStatus(error instanceof Error ? error.message : "Could not save this plan.");
        setSavingPlan(false);
        return;
      }
    } else {
      try {
        const key = `axon-fit:${gymSlug}:coach-plans`;
        const raw = window.localStorage.getItem(key);
        const plans = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        window.localStorage.setItem(
          key,
          JSON.stringify({
            ...plans,
            [editMember.id]: { dailyCalories: calories, proteinGrams: protein, planTitle },
          }),
        );
      } catch {
        setSaveStatus("Could not save the plan in this browser.");
        setSavingPlan(false);
        return;
      }
    }
    setSavingPlan(false);
    setSaveStatus(`Updated plan and macros for ${editMember.name}.`);
    setEditMember(null);
  }

  return (
    <>
      <section className="mb-6 grid gap-5 xl:grid-cols-[1fr_1.2fr]">
        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <CalendarDays className="size-5 text-[#0f766e]" /> Today&apos;s live floor
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { title: "1-on-1 PT · Jordan Lee", time: "4:30 PM", place: "Strength floor · Bay 2", status: "Confirmed" },
              { title: "Group Turf · Sam Rivera", time: "6:00 PM", place: "Turf lane · 8 / 12 spots", status: "4 spots left" },
              { title: "Athletic Engine · Riley Morgan", time: "6:45 PM", place: "Turf lane · 10 / 14 spots", status: "4 spots left" },
            ].map((session) => (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3" key={session.title}>
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#e8f3f0] text-[#0f766e]"><Clock3 className="size-4" /></span>
                  <div className="min-w-0"><p className="truncate text-sm font-semibold">{session.title}</p><p className="mt-1 truncate text-xs text-slate-500">{session.time} · {session.place}</p></div>
                </div>
                <Badge variant="secondary">{session.status}</Badge>
              </div>
            ))}
            <p className="text-xs text-slate-500">Floor schedule · all times local to the club.</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg">
              <MessageCircle className="size-5 text-[#0f766e]" /> Coach inbox
            </CardTitle>
            <Badge variant="secondary">{threads.length} {threads.length === 1 ? "thread" : "threads"}</Badge>
          </CardHeader>
          <CardContent>
            {threads.length > 0 ? (
              <div className="grid gap-4 lg:grid-cols-[170px_1fr]">
                <div className="space-y-2">
                  {threads.map((thread) => (
                    <button
                      aria-pressed={selectedThread?.id === thread.id}
                      className={`w-full rounded-xl border p-3 text-left ${selectedThread?.id === thread.id ? "border-[#0f766e] bg-[#e8f3f0]" : "border-slate-200 hover:bg-slate-50"}`}
                      key={thread.id}
                      onClick={() => setSelectedMemberId(thread.id)}
                      type="button"
                    >
                      <p className="truncate text-sm font-bold">{thread.name}</p>
                      <p className="mt-1 truncate text-xs text-slate-500">{thread.latest?.body ?? "No messages yet"}</p>
                    </button>
                  ))}
                </div>
                {selectedThread && (
                  <div>
                    <div aria-live="polite" className="max-h-52 space-y-2 overflow-y-auto rounded-xl bg-[#faf9f6] p-3">
                      {selectedThread.messages.map((message) => (
                        <div className={`max-w-[90%] rounded-xl p-3 text-sm ${message.senderRole === "member" ? "bg-white shadow-sm" : "ml-auto bg-[#e8f3f0] text-[#134e4a]"}`} key={message.id}>
                          <p className="mb-1 text-[10px] font-bold uppercase opacity-60">{message.senderRole === "member" ? "Member" : "Staff"} · {message.sentAt}</p>
                          <p className="leading-5">{message.body}</p>
                        </div>
                      ))}
                    </div>
                    <form className="mt-2 flex gap-2" onSubmit={sendReply}>
                      <Input aria-label={`Reply to ${selectedThread.name}`} maxLength={1000} onChange={(event) => setReply(event.target.value)} placeholder="Write a coach reply…" value={reply} />
                      <Button className="shrink-0 rounded-xl bg-[#0f766e] text-white hover:bg-[#115e59]" disabled={!reply.trim()} type="submit"><Send className="size-4" /><span className="sr-only">Send reply</span></Button>
                    </form>
                  </div>
                )}
              </div>
            ) : (
              <p className="rounded-xl bg-[#faf9f6] p-5 text-sm text-slate-500">
                {loadingMessages ? "Loading member messages…" : "Member questions and form-check requests will appear here."}
              </p>
            )}
            {messageError && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">{messageError}</p>}
          </CardContent>
        </Card>
      </section>

      <section className="mb-6 grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Card className="border-slate-200 bg-white">
          <CardHeader className="flex-row items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="size-5 text-[#0f766e]" /> Priority member care
            </CardTitle>
            <Badge className="border-0 bg-amber-50 text-amber-800">{careMembers.length} follow-ups</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            {careMembers.map((member) => (
              <div className="rounded-xl border border-slate-100 p-4" key={member.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="font-bold">{member.name}</p><p className="mt-1 text-xs text-slate-500">{member.lastWorkoutDate} · {member.adherence}% adherence</p></div>
                  <Button className="rounded-full" disabled={careLoading === member.id} onClick={() => void draftCareCheckin(member)} type="button" variant="outline">
                    <Sparkles className="size-4" /> {careLoading === member.id ? "Drafting…" : "AI check-in"}
                  </Button>
                </div>
                {careDrafts[member.id] && <p className="mt-3 rounded-lg bg-[#faf9f6] p-3 text-sm leading-6 text-slate-700">{careDrafts[member.id]}</p>}
              </div>
            ))}
            {careMembers.length === 0 && <p className="text-sm text-slate-500">No priority follow-ups today.</p>}
            {messageError && <p className="text-xs text-red-700">{messageError}</p>}
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg"><Users className="size-5 text-[#0f766e]" /> Membership renewals</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {renewals.map((member) => (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3" key={member.id}>
                <div className="min-w-0"><p className="truncate text-sm font-semibold">{member.name}</p><p className="mt-1 text-xs text-slate-500">{member.plan} · {member.date}</p></div>
                <Button className="shrink-0 rounded-full" onClick={() => void draftRenewalReminder(member.name)} size="sm" type="button" variant="outline">
                  <Check className="size-3.5" /> Reminder
                </Button>
              </div>
            ))}
            {renewalStatus && <p className="rounded-lg bg-[#e8f3f0] p-3 text-xs leading-5 text-[#134e4a]" role="status">{renewalStatus}</p>}
          </CardContent>
        </Card>
      </section>

      <Card className="border-slate-200 bg-white">
        <CardHeader className="flex-row items-center justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-[#0f766e]">Personalized programming</p><CardTitle className="mt-1 text-lg">Direct coach plan &amp; macro editor</CardTitle></div>
          <ChevronDown className="size-5 text-slate-400" />
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500"><tr><th className="pb-3 font-medium">Member</th><th className="pb-3 font-medium">Goal</th><th className="pb-3 font-medium">Plan focus</th><th className="pb-3 text-right font-medium">Action</th></tr></thead>
              <tbody>
                {members.slice(0, 6).map((member) => (
                  <tr className="border-b border-slate-100 last:border-0" key={member.id}>
                    <td className="py-3 font-semibold">{member.name}</td><td className="py-3 text-slate-500">{member.goal}</td><td className="py-3 text-slate-500">Adaptive strength</td>
                    <td className="py-3 text-right"><Button onClick={() => { setEditMember(member); setCalories(member.dailyCalories ?? demoPortalConfig.dailyCalories); setProtein(member.proteinGrams ?? demoPortalConfig.proteinGrams); setPlanTitle(member.planTitle ?? "Adaptive Strength · 3 days"); setSaveStatus(""); }} size="sm" type="button" variant="outline">Edit plan &amp; macros</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {saveStatus && <p className="mt-3 text-sm text-[#0f766e]" role="status">{saveStatus}</p>}
        </CardContent>
      </Card>

      {editMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm" role="presentation">
          <section aria-label={`Edit ${editMember.name}'s training plan`} aria-modal="true" className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl" role="dialog">
            <div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-wide text-[#0f766e]">Coach workspace</p><h2 className="mt-1 text-xl font-bold">Plan &amp; macro editor</h2><p className="mt-1 text-sm text-slate-500">{editMember.name} · {editMember.goal}</p></div><button aria-label="Close editor" className="rounded-full p-2 hover:bg-slate-100" onClick={() => setEditMember(null)} type="button"><X className="size-4" /></button></div>
            <form className="mt-5 space-y-4" onSubmit={savePlan}>
              <label className="block space-y-1.5 text-sm font-medium">Training block title<Input maxLength={100} onChange={(event) => setPlanTitle(event.target.value)} required value={planTitle} /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1.5 text-sm font-medium">Daily calories<Input max="6000" min="800" onChange={(event) => setCalories(Number(event.target.value))} required type="number" value={calories} /></label>
                <label className="block space-y-1.5 text-sm font-medium">Protein target (g)<Input max="400" min="20" onChange={(event) => setProtein(Number(event.target.value))} required type="number" value={protein} /></label>
              </div>
              <p className="text-xs leading-5 text-slate-500">Changes are saved to the member&apos;s plan when a Supabase profile is available; demo edits stay in this browser.</p>
              {saveStatus && <p className="text-sm text-red-700">{saveStatus}</p>}
              <Button className="w-full rounded-xl bg-[#0f766e] text-white hover:bg-[#115e59]" disabled={savingPlan} type="submit">{savingPlan ? "Saving…" : "Save coach plan"}</Button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
