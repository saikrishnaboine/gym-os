import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Dumbbell,
  Sparkles,
} from "lucide-react";

import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#faf9f6] text-[#17201f]">
      <header className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-3" aria-label="Axon Fit home">
          <span className="flex size-10 items-center justify-center rounded-xl bg-[#0f766e] text-white">
            <Dumbbell className="size-5" />
          </span>
          <span className="font-heading text-lg font-extrabold tracking-tight">AXON FIT</span>
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-slate-500 sm:inline">Built for better training.</span>
          <Link
            href="/portal/axon-fit"
            className={buttonVariants({
              size: "sm",
              className: "rounded-full bg-[#0f766e] px-5 text-white hover:bg-[#115e59]",
            })}
          >
            Member portal <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 pb-16 pt-8 lg:grid-cols-[0.9fr_1.1fr] lg:pb-24 lg:pt-12">
        <div className="max-w-xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-teal-900/10 bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#0f766e]">
            <Sparkles className="size-3.5" /> Adaptive AI Gym OS
          </div>
          <h1 className="text-5xl font-extrabold leading-[1.05] tracking-[-0.05em] sm:text-6xl lg:text-7xl">
            Stronger, with a plan that{" "}
            <span className="text-[#0f766e]">moves with you.</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-slate-600">
            Training, nutrition, and coaching in one considered space. Built
            around your goals, your schedule, and how you feel today.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/portal/axon-fit"
              className={buttonVariants({
                size: "lg",
                className: "h-12 rounded-full bg-[#0f766e] px-7 text-white hover:bg-[#115e59]",
              })}
            >
              Enter Axon Fit <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/portal/axon-fit/onboarding"
              className={buttonVariants({
                size: "lg",
                variant: "outline",
                className: "h-12 rounded-full border-slate-300 bg-white px-6",
              })}
            >
              Build my plan
            </Link>
          </div>
          <div className="mt-12 flex items-center gap-4 border-t border-slate-200 pt-6">
            <div className="flex -space-x-2">
              {["#d7e9df", "#e7d8c8", "#cadfe2"].map((color, i) => (
                <span
                  key={color}
                  className="flex size-9 items-center justify-center rounded-full border-2 border-[#faf9f6] text-xs font-bold text-[#175650]"
                  style={{ backgroundColor: color }}
                >
                  {["A", "J", "M"][i]}
                </span>
              ))}
            </div>
            <p className="text-sm text-slate-600">
              <strong className="text-slate-900">Training that adapts.</strong>{" "}
              Real coaching, personal progress.
            </p>
            <ArrowDownRight className="ml-auto hidden size-5 text-[#0f766e] sm:block" />
          </div>
        </div>

        <div className="relative">
          <div
            role="img"
            aria-label="Athlete training in a sunlit strength studio"
            className="relative min-h-[420px] overflow-hidden rounded-[2rem] bg-[#d7e2db] bg-cover bg-center shadow-2xl shadow-teal-950/10 sm:min-h-[560px]"
            style={{
              backgroundImage:
                "linear-gradient(180deg,rgba(8,28,25,.03),rgba(8,28,25,.28)),url(https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1400&q=85)",
            }}
          >
            <div className="absolute inset-x-5 bottom-5 rounded-2xl border border-white/40 bg-white/90 p-5 shadow-lg backdrop-blur-md sm:inset-x-7 sm:bottom-7 sm:p-6">
              <div className="flex items-start justify-between gap-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0f766e]">Today · Strength</p>
                  <h2 className="mt-2 text-xl font-bold">Build with intention.</h2>
                  <p className="mt-1 text-sm text-slate-500">Your training, your pace.</p>
                </div>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#e8f3f0] text-[#0f766e]">
                  <Dumbbell className="size-5" />
                </span>
              </div>
              <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full w-2/3 rounded-full bg-[#0f766e]" />
              </div>
              <div className="mt-2 flex justify-between text-xs text-slate-500">
                <span>Session readiness</span><span>On track · 67%</span>
              </div>
            </div>
          </div>
          <div className="absolute -left-4 top-10 hidden rounded-2xl border border-white bg-white p-4 shadow-xl sm:block lg:-left-8">
            <p className="text-xs font-medium text-slate-500">Your next best set</p>
            <p className="mt-1 text-lg font-bold">+2.5 <span className="text-sm font-medium text-slate-500">kg</span></p>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white/70">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-6 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>AXON FIT · Move well. Get stronger.</span>
          <span>Training, plates &amp; food. All in your corner.</span>
        </div>
      </footer>
    </main>
  );
}
