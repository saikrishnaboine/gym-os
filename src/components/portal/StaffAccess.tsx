"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LockKeyhole, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type StaffAccessProps = {
  gymSlug: string;
  demoMode: boolean;
};

export function StaffAccessButton({ gymSlug, demoMode }: StaffAccessProps) {
  const [open, setOpen] = useState(false);

  if (!demoMode) {
    return (
      <Link
        aria-label="Staff Portal"
        href={`/portal/${gymSlug}/admin`}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 sm:text-sm"
      >
        <LockKeyhole className="size-4" />
        <span className="hidden sm:inline">Staff Portal</span>
      </Link>
    );
  }

  return (
    <>
      <Button
        aria-label="Staff Portal"
        type="button"
        variant="outline"
        className="h-9 gap-2 rounded-lg border-slate-200 bg-white px-3 text-xs font-semibold sm:text-sm"
        onClick={() => setOpen(true)}
      >
        <LockKeyhole className="size-4" />
        <span className="hidden sm:inline">Staff Portal</span>
      </Button>
      {open && (
        <StaffPinDialog
          gymSlug={gymSlug}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function StaffPinDialog({
  gymSlug,
  onClose,
}: {
  gymSlug: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function unlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/portal/staff-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gymSlug, pin }),
      });
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        throw new Error(result.error || "Staff access could not be verified.");
      }
      onClose();
      router.push(`/portal/${gymSlug}/admin`);
      router.refresh();
    } catch (accessError) {
      setError(
        accessError instanceof Error
          ? accessError.message
          : "Staff access could not be verified.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="staff-pin-title"
        aria-modal="true"
        className="w-full max-w-sm rounded-2xl border border-white/60 bg-white p-6 shadow-2xl"
        role="dialog"
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0f766e]">
              Recruiter Demo Mode
            </p>
            <h2 id="staff-pin-title" className="mt-2 text-xl font-bold">
              Staff Portal
            </h2>
          </div>
          <button
            aria-label="Close staff access"
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
            onClick={onClose}
            type="button"
          >
            <X className="size-4" />
          </button>
        </div>
        <form className="mt-5 space-y-3" onSubmit={unlock}>
          <label className="block text-sm font-medium" htmlFor="staff-pin">
            Four-digit staff PIN
          </label>
          <Input
            autoFocus
            autoComplete="one-time-code"
            id="staff-pin"
            inputMode="numeric"
            maxLength={4}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))}
            placeholder="••••"
            value={pin}
          />
          {error && <p className="text-sm text-red-700">{error}</p>}
          <Button
            className="w-full bg-[#0f766e] text-white hover:bg-[#115e59]"
            disabled={pin.length !== 4 || submitting}
            type="submit"
          >
            {submitting ? "Verifying…" : "Unlock staff view"}
          </Button>
          <p className="text-center text-xs text-slate-500">
            Demo PIN: <strong>2026</strong>
          </p>
        </form>
      </section>
    </div>
  );
}

export function StaffPortalGate({
  gymSlug,
  mode,
  error,
}: {
  gymSlug: string;
  mode: "demo" | "supabase";
  error?: string | null;
}) {
  if (mode === "demo") {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-lg items-center px-6 py-12">
        <div className="w-full rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#e8f3f0] text-[#0f766e]">
            <LockKeyhole className="size-6" />
          </span>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-[#0f766e]">
            Staff access required
          </p>
          <h1 className="mt-2 text-2xl font-bold">This area is for coaches.</h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            Unlock the demo command center with the recruiter PIN.
          </p>
          <div className="mt-6">
            <StaffAccessButton gymSlug={gymSlug} demoMode />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-lg items-center px-6 py-12">
      <div className="w-full rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#e8f3f0] text-[#0f766e]">
          <LockKeyhole className="size-6" />
        </span>
        <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-[#0f766e]">
          Supabase staff authorization
        </p>
        <h1 className="mt-2 text-2xl font-bold">Coach or owner access only.</h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          Sign in with an account assigned the coach or owner role for this club.
          Demo PIN access is disabled when Supabase is configured.
        </p>
        {error && (
          <p className="mt-4 rounded-lg bg-red-50 p-3 text-left text-sm text-red-700">
            We could not verify your staff role: {error}
          </p>
        )}
        <Link
          className="mt-6 inline-flex rounded-full border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          href={`/portal/${gymSlug}`}
        >
          Return to member portal
        </Link>
      </div>
    </main>
  );
}
