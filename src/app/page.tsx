import Link from "next/link";
import { ArrowRight, Dumbbell } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 px-6 text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(37,99,235,0.28),_transparent_38%)]" />
      <section className="relative mx-auto flex max-w-3xl flex-col items-center text-center">
        <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/10">
          <Dumbbell className="size-7" />
        </div>
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.24em] text-blue-400">
          Gym OS
        </p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
          Training operations, beautifully organized.
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">
          Run plans, workouts, and member progress from one flexible,
          white-labeled portal.
        </p>
        <Link
          href="/portal/apex-performance"
          className={buttonVariants({
            size: "lg",
            className:
              "mt-8 h-12 rounded-full bg-blue-600 px-7 text-base hover:bg-blue-500",
          })}
        >
          Launch Demo Portal
          <ArrowRight className="size-4" />
        </Link>
      </section>
    </main>
  );
}
