"use client";

import Link from "next/link";
import type { FormEvent, ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Clipboard,
  Clock3,
  Dumbbell,
  Flame,
  HeartPulse,
  MessageCircle,
  Plus,
  Salad,
  ShoppingBasket,
  Sparkles,
  Trophy,
  Weight,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { MemberPortalConfig, MesocyclePlan } from "@/lib/ai/schemas";

type Workspace = "workout" | "diet" | "progress" | "coach";
type DietStyle =
  | "Balanced Athletic"
  | "Indian High-Protein"
  | "Vegetarian Performance"
  | "Low-Carb Lean Cut";
type Food = {
  name: string;
  calories: number;
  protein: number;
  image: string;
  ingredients: string[];
  steps: string[];
};
type CoachMessage = {
  id: string;
  memberId: string;
  senderRole: "member" | "coach" | "owner";
  body: string;
  sentAt: string;
};
type MemberData = {
  messages: CoachMessage[];
  bookings: string[];
  weights: { date: string; kg: number }[];
  meals: { name: string; calories: number; time: string; date: string }[];
};

const foodByStyle: Record<DietStyle, Food[]> = {
  "Balanced Athletic": [
    {
      name: "Salmon power bowl",
      calories: 540,
      protein: 42,
      image:
        "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=700&q=80",
      ingredients: ["Salmon", "Brown rice", "Avocado", "Cucumber", "Lemon yogurt"],
      steps: [
        "Cook the brown rice until tender and fluff with a fork.",
        "Season and sear salmon for 3–4 minutes per side.",
        "Slice the avocado and cucumber; whisk yogurt with lemon.",
        "Build the bowl and finish with the lemon yogurt dressing.",
      ],
    },
    {
      name: "Chicken quinoa plate",
      calories: 495,
      protein: 46,
      image:
        "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=700&q=80",
      ingredients: ["Chicken breast", "Quinoa", "Roasted peppers", "Spinach"],
      steps: [
        "Rinse quinoa and simmer until its grains open.",
        "Grill chicken with smoked paprika until cooked through.",
        "Roast peppers with olive oil and a pinch of salt.",
        "Serve with baby spinach and a squeeze of lemon.",
      ],
    },
  ],
  "Indian High-Protein": [
    {
      name: "Paneer tikka protein bowl",
      calories: 520,
      protein: 38,
      image:
        "https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=700&q=80",
      ingredients: ["Paneer", "Greek yogurt", "Basmati rice", "Bell pepper", "Garam masala"],
      steps: [
        "Marinate paneer and peppers in yogurt, lemon, and garam masala.",
        "Grill or pan-sear until the edges are lightly charred.",
        "Steam basmati rice with cumin seeds.",
        "Serve with mint yogurt and fresh coriander.",
      ],
    },
    {
      name: "Chicken dal power plate",
      calories: 570,
      protein: 51,
      image:
        "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=700&q=80",
      ingredients: ["Chicken thigh", "Red lentils", "Tomato", "Spinach", "Turmeric"],
      steps: [
        "Simmer lentils with tomato, turmeric, and ginger until soft.",
        "Season and sear chicken until golden and cooked through.",
        "Fold spinach into the hot dal until wilted.",
        "Serve together with a spoon of cooling yogurt.",
      ],
    },
  ],
  "Vegetarian Performance": [
    {
      name: "Crispy tofu grain bowl",
      calories: 480,
      protein: 34,
      image:
        "https://images.unsplash.com/photo-1511690743698-d9d85f2fbf38?auto=format&fit=crop&w=700&q=80",
      ingredients: ["Extra-firm tofu", "Farro", "Edamame", "Carrot", "Sesame"],
      steps: [
        "Press tofu, cube it, and coat lightly with cornstarch.",
        "Pan-crisp tofu on each side until golden.",
        "Cook farro and steam edamame while the tofu cooks.",
        "Add ribbons of carrot and finish with sesame dressing.",
      ],
    },
    {
      name: "Lentil feta salad",
      calories: 430,
      protein: 27,
      image:
        "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=700&q=80",
      ingredients: ["Green lentils", "Feta", "Tomatoes", "Cucumber", "Parsley"],
      steps: [
        "Simmer lentils until tender but still holding their shape.",
        "Chop cucumber and tomatoes; crumble the feta.",
        "Toss everything with olive oil, lemon, and chopped parsley.",
        "Season to taste and serve warm or chilled.",
      ],
    },
  ],
  "Low-Carb Lean Cut": [
    {
      name: "Herb chicken & greens",
      calories: 390,
      protein: 48,
      image:
        "https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=700&q=80",
      ingredients: ["Chicken breast", "Broccoli", "Greek yogurt", "Dill", "Lemon"],
      steps: [
        "Roast broccoli with olive oil at 220°C until the tips turn crisp.",
        "Season chicken with garlic, dill, and lemon zest.",
        "Pan-sear until cooked through and rest for five minutes.",
        "Stir lemon into yogurt and serve as a quick herb sauce.",
      ],
    },
    {
      name: "Seared tuna crunch salad",
      calories: 360,
      protein: 43,
      image:
        "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=700&q=80",
      ingredients: ["Tuna steak", "Mixed greens", "Radish", "Avocado", "Sesame"],
      steps: [
        "Pat tuna dry and season with pepper and sesame.",
        "Sear in a hot pan for 60–90 seconds per side.",
        "Arrange greens, sliced radish, and avocado in a bowl.",
        "Slice tuna across the grain and drizzle with citrus dressing.",
      ],
    },
  ],
};

const dietStyles = Object.keys(foodByStyle) as DietStyle[];
const classSchedule = [
  { id: "pt-1", title: "1-on-1 Strength PT", coach: "Jordan Lee", time: "Today · 4:30 PM", spots: 1 },
  { id: "turf-1", title: "Group Turf Conditioning", coach: "Sam Rivera", time: "Today · 6:00 PM", spots: 8 },
  { id: "turf-2", title: "Athletic Engine", coach: "Riley Morgan", time: "Tomorrow · 7:00 AM", spots: 3 },
];
const startingWeights = [
  { date: "Nov 12", kg: 75.8 },
  { date: "Nov 16", kg: 75.4 },
  { date: "Nov 20", kg: 75.7 },
  { date: "Nov 24", kg: 75.1 },
  { date: "Nov 28", kg: 74.9 },
  { date: "Dec 02", kg: 74.8 },
  { date: "Dec 06", kg: 74.5 },
];
const demoMessages: CoachMessage[] = [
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

function readMemberData(gymSlug: string): MemberData | null {
  try {
    const raw = window.localStorage.getItem(storageKey(gymSlug));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MemberData>;
    return {
      messages: Array.isArray(parsed.messages) ? parsed.messages : demoMessages,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
      weights: Array.isArray(parsed.weights) ? parsed.weights : startingWeights,
      meals: Array.isArray(parsed.meals) ? parsed.meals : [],
    };
  } catch {
    return null;
  }
}

function todayLabel() {
  return new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());
}

function todayDateKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-label={title}
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/60 bg-white p-5 shadow-2xl sm:p-7"
        role="dialog"
      >
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-xl font-bold">{title}</h2>
          <button
            aria-label="Close dialog"
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
            onClick={onClose}
            type="button"
          >
            <X className="size-4" />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function plateBreakdown(targetKg: number) {
  let remainder = Math.max(0, targetKg - 20) / 2;
  const plateSizes = [25, 20, 15, 10, 5, 2.5, 1.25];
  const result: { plate: number; count: number }[] = [];
  for (const plate of plateSizes) {
    const count = Math.floor((remainder + 0.0001) / plate);
    if (count) result.push({ plate, count });
    remainder = Math.round((remainder - count * plate) * 100) / 100;
  }
  return result;
}

export function MemberWorkspaces({
  gymSlug,
  memberName,
  portalConfig,
  plan,
  supabaseConfigured,
}: {
  gymSlug: string;
  memberName: string;
  portalConfig: MemberPortalConfig;
  plan: MesocyclePlan;
  supabaseConfigured: boolean;
}) {
  const [workspace, setWorkspace] = useState<Workspace>("workout");
  const [dayIndex, setDayIndex] = useState(0);
  const [dietStyle, setDietStyle] = useState<DietStyle>("Balanced Athletic");
  const [foods, setFoods] = useState<Record<DietStyle, number>>({
    "Balanced Athletic": 0,
    "Indian High-Protein": 0,
    "Vegetarian Performance": 0,
    "Low-Carb Lean Cut": 0,
  });
  const [expandedFood, setExpandedFood] = useState<string | null>(null);
  const [modal, setModal] = useState<"grocery" | "plates" | null>(null);
  const [targetWeight, setTargetWeight] = useState(80);
  const [weightInput, setWeightInput] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const [messageError, setMessageError] = useState("");
  const [syncError, setSyncError] = useState("");
  const [restSeconds, setRestSeconds] = useState(0);
  const [data, setData] = useState<MemberData>({
    messages: demoMessages,
    bookings: [],
    weights: startingWeights,
    meals: [],
  });
  const [ready, setReady] = useState(!supabaseConfigured);

  useEffect(() => {
    if (!supabaseConfigured) {
      const syncDemoData = () => {
        const saved = readMemberData(gymSlug);
        if (saved) setData(saved);
      };
      syncDemoData();
      window.addEventListener("storage", syncDemoData);
      return () => window.removeEventListener("storage", syncDemoData);
    }

    const controller = new AbortController();
    const refreshMessages = () => {
      void fetch(`/api/portal/messages?gymSlug=${encodeURIComponent(gymSlug)}`, {
        signal: controller.signal,
      })
        .then(async (response) => {
          const result = (await response.json()) as {
            messages?: CoachMessage[];
            error?: string;
          };
          if (!response.ok) throw new Error(result.error || "Could not load coach messages.");
          if (result.messages) setData((current) => ({ ...current, messages: result.messages! }));
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          setSyncError(error instanceof Error ? error.message : "Could not load messages.");
        })
        .finally(() => setReady(true));
    };
    refreshMessages();
    const refreshInterval = window.setInterval(refreshMessages, 15000);
    return () => {
      controller.abort();
      window.clearInterval(refreshInterval);
    };
  }, [gymSlug, supabaseConfigured]);

  useEffect(() => {
    if (!restSeconds) return;
    const timer = window.setTimeout(() => {
      if (restSeconds > 1) {
        setRestSeconds(restSeconds - 1);
        return;
      }

      setRestSeconds(0);
      try {
        const AudioContextClass =
          window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioContextClass) {
          const context = new AudioContextClass();
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          oscillator.frequency.value = 880;
          gain.gain.value = 0.08;
          oscillator.connect(gain);
          gain.connect(context.destination);
          oscillator.start();
          oscillator.stop(context.currentTime + 0.22);
          oscillator.onended = () => void context.close();
        }
      } catch {
        setSyncError("Audio is unavailable; the rest timer still completed.");
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [restSeconds]);

  const currentDay = plan.weeklyDays[dayIndex] ?? plan.weeklyDays[0];
  const mealsForStyle = foodByStyle[dietStyle];
  const activeFood = mealsForStyle[foods[dietStyle] % mealsForStyle.length];
  const todaysMeals = data.meals.filter((meal) => meal.date === todayDateKey());
  const caloriesLogged = todaysMeals.reduce((sum, meal) => sum + meal.calories, 0);
  const caloriesRemaining = Math.max(0, portalConfig.dailyCalories - caloriesLogged);
  const bookings = data.bookings;
  const groceryCategories = useMemo(
    () => ({
      Produce: ["Baby spinach", "Avocado", "Cucumber", "Lemons", "Fresh herbs"],
      "Protein & dairy": ["Salmon or chicken", "Greek yogurt", "Eggs", "Feta"],
      "Grains & pantry": ["Brown rice", "Quinoa", "Extra-virgin olive oil", "Sesame"],
    }),
    [],
  );

  function updateMemberData(update: (current: MemberData) => MemberData) {
    const updated = update(data);
    setData(updated);
    if (!supabaseConfigured) {
      try {
        window.localStorage.setItem(storageKey(gymSlug), JSON.stringify(updated));
      } catch {
        setSyncError("Your browser could not save demo updates. Check available storage.");
      }
    }
  }

  function logMeal(food: Food) {
    updateMemberData((current) => ({
      ...current,
      meals: [
        ...current.meals,
        {
          name: food.name,
          calories: food.calories,
          time: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
          date: todayDateKey(),
        },
      ],
    }));
  }

  function addWeighIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const kg = Number(weightInput);
    if (!Number.isFinite(kg) || kg < 25 || kg > 300) return;
    updateMemberData((current) => ({
      ...current,
      weights: [
        ...current.weights,
        { date: new Date().toLocaleDateString("en", { month: "short", day: "numeric" }), kg },
      ].slice(-10),
    }));
    setWeightInput("");
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = messageInput.trim();
    if (!body) return;
    setMessageError("");
    if (supabaseConfigured) {
      try {
        const response = await fetch("/api/portal/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ gymSlug, body }),
        });
        const result = (await response.json()) as {
          message?: CoachMessage;
          error?: string;
        };
        if (!response.ok || !result.message) {
          throw new Error(result.error || "Your message could not be sent.");
        }
        updateMemberData((current) => ({
          ...current,
          messages: [...current.messages, result.message!],
        }));
      } catch (error) {
        setMessageError(error instanceof Error ? error.message : "Your message could not be sent.");
        return;
      }
    } else {
      updateMemberData((current) => ({
        ...current,
        messages: [
          ...current.messages,
          {
            id: `member-${Date.now()}`,
            memberId: "demo-maya",
            senderRole: "member",
            body,
            sentAt: new Date().toLocaleString(),
          },
        ],
      }));
    }
    setMessageInput("");
  }

  function bookClass(classId: string) {
    if (bookings.includes(classId)) {
      updateMemberData((current) => ({
        ...current,
        bookings: current.bookings.filter((id) => id !== classId),
      }));
      return;
    }
    updateMemberData((current) => ({
      ...current,
      bookings: [...current.bookings, classId],
    }));
  }

  async function copyGroceryList() {
    const list = Object.entries(groceryCategories)
      .map(([category, items]) => `${category}\n${items.map((item) => `• ${item}`).join("\n")}`)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(list);
      setSyncError("Weekly grocery list copied.");
    } catch {
      setSyncError("Clipboard access was denied. Select and copy the grocery list.");
    }
  }

  function addOneRepMaxLift(lift: string, value: number) {
    return (
      <div key={lift} className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-semibold">{lift}</span>
          <span className="text-lg font-bold text-[#0f766e]">{value} kg</span>
        </div>
        <svg
          aria-label={`${lift} estimated one-rep max progression`}
          className="h-20 w-full overflow-visible"
          role="img"
          viewBox="0 0 300 80"
        >
          <title>{lift} estimated one-rep max progression</title>
          <path d="M4 68H296" fill="none" stroke="#e5e7eb" strokeWidth="1" />
          <polyline
            fill="none"
            points="4,62 52,54 100,49 148,40 196,34 244,22 296,12"
            stroke="#0f766e"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="3"
          />
          {[4, 52, 100, 148, 196, 244, 296].map((x, index) => (
            <circle
              key={x}
              cx={x}
              cy={[62, 54, 49, 40, 34, 22, 12][index]}
              fill="#fff"
              r="3"
              stroke="#0f766e"
              strokeWidth="2"
            />
          ))}
        </svg>
        <div className="mt-1 flex justify-between text-[10px] text-slate-400">
          <span>6 weeks ago</span><span>Today · Epley estimate</span>
        </div>
      </div>
    );
  }

  const weightCoordinates = data.weights.map((entry, index) => {
    const minWeight = Math.min(...data.weights.map((item) => item.kg)) - 0.8;
    const maxWeight = Math.max(...data.weights.map((item) => item.kg)) + 0.8;
    const x = data.weights.length < 2 ? 10 : 10 + (index / (data.weights.length - 1)) * 280;
    const y = 108 - ((entry.kg - minWeight) / (maxWeight - minWeight || 1)) * 88;
    return { ...entry, x, y };
  });

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
      <section className="mb-7 overflow-hidden rounded-[2rem] bg-[#0f3f3c] text-white">
        <div className="grid items-center gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:px-10">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.17em] text-teal-200">
              <Sparkles className="size-3.5" /> Axon Fit · Adaptive training
            </p>
            <h1 className="max-w-3xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              {memberName ? `Good to see you, ${memberName.split(" ")[0]}.` : portalConfig.heroHeadline}
            </h1>
            <p className="mt-3 text-sm text-teal-50/80">
              {todayLabel()} <span className="px-1">·</span> {portalConfig.coachNote}
            </p>
          </div>
          <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-4">
            <span className="flex size-11 items-center justify-center rounded-full bg-white/15">
              <Flame className="size-5 text-amber-200" />
            </span>
            <div>
              <p className="text-xs text-teal-100/80">Daily energy left</p>
              <p className="text-xl font-bold">{caloriesRemaining.toLocaleString()} <span className="text-sm font-medium">kcal</span></p>
            </div>
            <div className="ml-1 min-w-20">
              <div className="h-1.5 rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-amber-200"
                  style={{ width: `${Math.min(100, (caloriesLogged / portalConfig.dailyCalories) * 100)}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] text-teal-100/80">of {portalConfig.dailyCalories} kcal</p>
            </div>
          </div>
        </div>
      </section>

      <div className="mb-6 flex gap-2 overflow-x-auto pb-2">
        {[
          ["workout", "Workout & Plates", Dumbbell],
          ["diet", "Diet & Grocery", Salad],
          ["progress", "Progress & PRs", Activity],
          ["coach", "Book & Coach Chat", MessageCircle],
        ].map(([id, label, Icon]) => {
          const TabIcon = Icon as typeof Dumbbell;
          return (
            <button
              key={id as string}
              aria-pressed={workspace === id}
              className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition ${
                workspace === id
                  ? "bg-[#0f766e] text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
              onClick={() => setWorkspace(id as Workspace)}
              type="button"
            >
              <TabIcon className="size-4" /> {label as string}
            </button>
          );
        })}
      </div>

      {workspace === "workout" && (
        <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            <Card className="border-slate-200 bg-white">
              <CardHeader className="flex-row items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#0f766e]">
                    {plan.splitName}
                  </p>
                  <CardTitle className="mt-1 text-2xl">Your training week</CardTitle>
                </div>
                <Badge className="border-0 bg-[#e8f3f0] text-[#0f766e]">{portalConfig.focusBadge}</Badge>
              </CardHeader>
              <CardContent>
                <div className="mb-5 flex gap-2 overflow-x-auto">
                  {plan.weeklyDays.map((day, index) => (
                    <button
                      key={day.dayNumber}
                      aria-pressed={dayIndex === index}
                      className={`min-w-24 rounded-xl border p-3 text-left ${
                        dayIndex === index
                          ? "border-[#0f766e] bg-[#e8f3f0]"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                      onClick={() => setDayIndex(index)}
                      type="button"
                    >
                      <span className="block text-xs text-slate-500">Day {day.dayNumber}</span>
                      <span className="mt-1 block truncate text-sm font-semibold">{day.title}</span>
                    </button>
                  ))}
                </div>
                <div className="rounded-2xl bg-[#faf9f6] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#0f766e]">{currentDay.focusArea}</p>
                      <h2 className="mt-1 text-2xl font-bold">{currentDay.title}</h2>
                      <p className="mt-1 text-sm text-slate-500">{currentDay.exercises.length} movements · progressive overload ready</p>
                    </div>
                    <Link
                      className="inline-flex items-center gap-2 rounded-full bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115e59]"
                      href={`/portal/${gymSlug}/workout/${dayIndex}`}
                    >
                      Start session <ArrowRight className="size-4" />
                    </Link>
                  </div>
                  <div className="mt-5 grid gap-2 sm:grid-cols-2">
                    {currentDay.exercises.map((exercise) => (
                      <div className="rounded-xl border border-slate-200 bg-white p-3" key={exercise.name}>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-semibold">{exercise.name}</span>
                          <Badge variant="secondary">{exercise.targetRpe} RPE</Badge>
                        </div>
                        <p className="mt-2 text-xs text-slate-500">
                          {exercise.sets} sets · {exercise.repRange} reps · {exercise.restSeconds}s rest
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button onClick={() => setModal("plates")} type="button" variant="outline" className="rounded-full bg-white">
                      <Weight className="size-4" /> Warm-up ramp & plates
                    </Button>
                    <Button
                      onClick={() => setRestSeconds((seconds) => seconds || currentDay.exercises[0]?.restSeconds || 90)}
                      type="button"
                      variant="outline"
                      className="rounded-full bg-white"
                    >
                      <Clock3 className="size-4" /> {restSeconds ? `${Math.floor(restSeconds / 60)}:${String(restSeconds % 60).padStart(2, "0")} rest` : "Start rest timer"}
                    </Button>
                    {restSeconds > 0 && (
                      <Button
                        onClick={() => setRestSeconds((seconds) => Math.max(0, seconds - 30))}
                        type="button"
                        variant="ghost"
                        className="rounded-full"
                      >
                        −30 sec
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
          <div className="space-y-5">
            <Card className="border-slate-200 bg-white">
              <CardHeader><CardTitle className="flex items-center gap-2 text-base"><HeartPulse className="size-4 text-[#0f766e]" /> Regulate for today</CardTitle></CardHeader>
              <CardContent>
                <p className="text-sm leading-6 text-slate-600">Use your warm-up sets to check readiness. If a joint is uncomfortable, tell your coach and request a joint-friendly exercise swap before loading.</p>
                <button className="mt-4 flex w-full items-center justify-between rounded-xl bg-[#faf9f6] p-3 text-left text-sm font-semibold" onClick={() => setWorkspace("coach")} type="button">
                  Message your coach <ChevronRight className="size-4 text-[#0f766e]" />
                </button>
              </CardContent>
            </Card>
            <Card className="border-slate-200 bg-white">
              <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Trophy className="size-4 text-[#0f766e]" /> Next-session target</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {currentDay.exercises.slice(0, 3).map((exercise) => (
                  <div className="rounded-xl border border-slate-100 p-3" key={exercise.name}>
                    <p className="text-sm font-semibold">{exercise.name}</p>
                    <p className="mt-1 text-xs text-slate-500">Aim for {exercise.repRange} reps at RPE {exercise.targetRpe}; add load only when all sets feel controlled.</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>
      )}

      {workspace === "diet" && (
        <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Card className="border-slate-200 bg-white">
            <CardHeader className="flex-row items-center justify-between gap-3">
              <div><p className="text-xs font-semibold uppercase tracking-wide text-[#0f766e]">Fuel with purpose</p><CardTitle className="mt-1 text-2xl">Diet &amp; Grocery</CardTitle></div>
              <Button onClick={() => setModal("grocery")} type="button" variant="outline" className="rounded-full">
                <ShoppingBasket className="size-4" /><span className="hidden sm:inline">Weekly list</span>
              </Button>
            </CardHeader>
            <CardContent>
              <label className="mb-5 block text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor="diet-style">Nutrition style</label>
              <select
                className="mb-5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium outline-none focus:border-[#0f766e] sm:max-w-sm"
                id="diet-style"
                onChange={(event) => setDietStyle(event.target.value as DietStyle)}
                value={dietStyle}
              >
                {dietStyles.map((style) => <option key={style}>{style}</option>)}
              </select>
              <div className="grid gap-4 md:grid-cols-2">
                {[activeFood].map((food) => {
                  const key = `${dietStyle}-${food.name}`;
                  const expanded = expandedFood === key;
                  return (
                    <article className="overflow-hidden rounded-2xl border border-slate-200" key={key}>
                      <div
                        aria-label={`${food.name} meal photo`}
                        className="h-40 bg-[#e5eee7] bg-cover bg-center"
                        role="img"
                        style={{ backgroundImage: `linear-gradient(180deg,transparent 55%,rgba(15,35,30,.28)),url(${food.image})` }}
                      />
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div><h3 className="font-bold">{food.name}</h3><p className="mt-1 text-xs text-slate-500">{food.calories} kcal · {food.protein}g protein</p></div>
                          <Button
                            aria-label="Swap dish"
                            className="size-9 shrink-0 rounded-full"
                            onClick={() => setFoods((current) => ({ ...current, [dietStyle]: (current[dietStyle] + 1) % mealsForStyle.length }))}
                            size="icon"
                            type="button"
                            variant="outline"
                          >
                            <Sparkles className="size-4" />
                          </Button>
                        </div>
                        <div className="mt-4 flex gap-2">
                          <Button onClick={() => logMeal(food)} type="button" className="flex-1 rounded-full bg-[#0f766e] text-white hover:bg-[#115e59]">
                            <Plus className="size-4" /> Log meal
                          </Button>
                          <Button onClick={() => setExpandedFood(expanded ? null : key)} type="button" variant="outline" className="rounded-full">
                            Recipe <ChevronDown className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
                          </Button>
                        </div>
                        {expanded && (
                          <div className="mt-4 border-t border-slate-100 pt-4">
                            <p className="text-xs font-bold uppercase tracking-wide text-[#0f766e]">Ingredients</p>
                            <p className="mt-2 text-xs leading-5 text-slate-600">{food.ingredients.join(" · ")}</p>
                            <p className="mt-4 text-xs font-bold uppercase tracking-wide text-[#0f766e]">Cook it step by step</p>
                            <ol className="mt-2 space-y-2">
                              {food.steps.map((step, stepIndex) => <li className="flex gap-2 text-xs leading-5 text-slate-600" key={step}><span className="font-bold text-[#0f766e]">{stepIndex + 1}.</span>{step}</li>)}
                            </ol>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </CardContent>
          </Card>
          <Card className="h-fit border-slate-200 bg-white">
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Flame className="size-4 text-[#0f766e]" /> Today&apos;s intake</CardTitle></CardHeader>
            <CardContent>
              <div className="rounded-2xl bg-[#faf9f6] p-4">
                <p className="text-3xl font-bold">{caloriesLogged.toLocaleString()} <span className="text-sm font-medium text-slate-500">/ {portalConfig.dailyCalories} kcal</span></p>
                <div className="mt-3 h-2 rounded-full bg-slate-200"><div className="h-full rounded-full bg-[#0f766e]" style={{ width: `${Math.min(100, caloriesLogged / portalConfig.dailyCalories * 100)}%` }} /></div>
                <p className="mt-2 text-xs text-slate-500">{caloriesRemaining.toLocaleString()} kcal remaining · protein target {portalConfig.proteinGrams}g</p>
              </div>
              {data.meals.length > 0 ? (
                <div className="mt-4 space-y-2">
                  {todaysMeals.slice(-4).reverse().map((meal, index) => <div className="flex justify-between gap-2 rounded-xl border border-slate-100 p-3 text-sm" key={`${meal.name}-${index}`}><span className="font-medium">{meal.name}<span className="ml-2 text-xs text-slate-400">{meal.time}</span></span><span className="shrink-0 text-slate-500">{meal.calories} kcal</span></div>)}
                </div>
              ) : <p className="mt-4 text-sm text-slate-500">Log a meal to start your daily food record.</p>}
              <Button onClick={() => setModal("grocery")} type="button" variant="outline" className="mt-4 w-full rounded-xl">
                <ShoppingBasket className="size-4" /> Generate weekly grocery list
              </Button>
            </CardContent>
          </Card>
        </section>
      )}

      {workspace === "progress" && (
        <section className="grid gap-5 lg:grid-cols-[1fr_1fr]">
          <Card className="border-slate-200 bg-white">
            <CardHeader className="flex-row items-center justify-between gap-3">
              <div><p className="text-xs font-semibold uppercase tracking-wide text-[#0f766e]">Your trend</p><CardTitle className="mt-1 text-2xl">Bodyweight</CardTitle></div>
              <Badge variant="secondary">{data.weights.at(-1)?.kg.toFixed(1) ?? "—"} kg latest</Badge>
            </CardHeader>
            <CardContent>
              <div className="rounded-2xl bg-[#faf9f6] p-4">
                <svg aria-label="Bodyweight trend chart" className="h-52 w-full overflow-visible" role="img" viewBox="0 0 300 130">
                  <title>Bodyweight trend over recent weigh-ins</title>
                  {[20, 48, 76, 104].map((y) => <line key={y} stroke="#e5e7eb" strokeDasharray="3 5" x1="0" x2="300" y1={y} y2={y} />)}
                  <polyline fill="none" points={weightCoordinates.map(({ x, y }) => `${x},${y}`).join(" ")} stroke="#0f766e" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" />
                  {weightCoordinates.map((point) => <circle cx={point.x} cy={point.y} fill="white" key={`${point.date}-${point.x}`} r="4" stroke="#0f766e" strokeWidth="2" />)}
                </svg>
                <div className="flex justify-between text-[10px] text-slate-400"><span>{data.weights[0]?.date}</span><span>Each weigh-in · weekly trend</span><span>{data.weights.at(-1)?.date}</span></div>
              </div>
              <form className="mt-4 flex gap-2" onSubmit={addWeighIn}>
                <Input aria-label="Weight in kilograms" max="300" min="25" onChange={(event) => setWeightInput(event.target.value)} placeholder="Today's weight (kg)" step="0.1" type="number" value={weightInput} />
                <Button className="shrink-0 rounded-xl bg-[#0f766e] text-white hover:bg-[#115e59]" type="submit"><Plus className="size-4" /> Log</Button>
              </form>
            </CardContent>
          </Card>
          <Card className="border-slate-200 bg-white">
            <CardHeader><div><p className="text-xs font-semibold uppercase tracking-wide text-[#0f766e]">Estimated strength</p><CardTitle className="mt-1 text-2xl">1-rep max trends</CardTitle></div></CardHeader>
            <CardContent className="space-y-3">
              {addOneRepMaxLift("Back squat", 112.5)}
              {addOneRepMaxLift("Bench press", 77.5)}
              {addOneRepMaxLift("Deadlift", 142.5)}
              <p className="text-xs text-slate-500">Estimates use the Epley formula from completed working sets; values are guides, not max-test targets.</p>
            </CardContent>
          </Card>
        </section>
      )}

      {workspace === "coach" && (
        <section className="grid gap-5 lg:grid-cols-[1fr_1fr]">
          <Card className="border-slate-200 bg-white">
            <CardHeader><div><p className="text-xs font-semibold uppercase tracking-wide text-[#0f766e]">Train together</p><CardTitle className="mt-1 text-2xl">Book a session</CardTitle></div></CardHeader>
            <CardContent className="space-y-3">
              {classSchedule.map((session) => {
                const booked = bookings.includes(session.id);
                const remaining = Math.max(0, session.spots - Number(booked));
                return (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4" key={session.id}>
                    <div className="min-w-0">
                      <p className="font-bold">{session.title}</p>
                      <p className="mt-1 text-sm text-slate-500">{session.coach} · {session.time}</p>
                      <p className="mt-2 text-xs font-medium text-[#0f766e]">{session.spots === 1 ? "One-on-one PT" : `${remaining} spots left`}</p>
                    </div>
                    <Button className={`rounded-full ${booked ? "" : "bg-[#0f766e] text-white hover:bg-[#115e59]"}`} onClick={() => bookClass(session.id)} type="button" variant={booked ? "outline" : "default"}>
                      {booked ? <><Check className="size-4" /> Cancel</> : <><CalendarDays className="size-4" /> Book</>}
                    </Button>
                  </div>
                );
              })}
              <p className="pt-1 text-xs text-slate-500">Bookings are held in your club account. Please cancel early if plans change.</p>
            </CardContent>
          </Card>
          <Card className="border-slate-200 bg-white">
            <CardHeader><div><p className="text-xs font-semibold uppercase tracking-wide text-[#0f766e]">Coach Q&amp;A · Form check</p><CardTitle className="mt-1 text-2xl">Your coaching thread</CardTitle></div></CardHeader>
            <CardContent>
              {syncError && <p className="mb-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">{syncError}</p>}
              <div aria-live="polite" className="max-h-80 space-y-3 overflow-y-auto rounded-2xl bg-[#faf9f6] p-4">
                {data.messages.length === 0 && <p className="text-sm text-slate-500">Start a conversation about a form check, training question, or recovery concern.</p>}
                {data.messages.map((message) => {
                  const ownMessage = message.senderRole === "member";
                  return (
                    <div className={`max-w-[90%] rounded-2xl p-3 ${ownMessage ? "ml-auto bg-[#0f766e] text-white" : "bg-white text-slate-800 shadow-sm"}`} key={message.id}>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-wide opacity-70">{ownMessage ? "You" : "Coach"} · {message.sentAt}</p>
                      <p className="text-sm leading-6">{message.body}</p>
                    </div>
                  );
                })}
              </div>
              <form className="mt-3 flex gap-2" onSubmit={sendMessage}>
                <Input aria-label="Message your coach" maxLength={1000} onChange={(event) => setMessageInput(event.target.value)} placeholder="Ask your coach or request a form check…" value={messageInput} />
                <Button className="shrink-0 rounded-xl bg-[#0f766e] text-white hover:bg-[#115e59]" disabled={!messageInput.trim()} type="submit">Send</Button>
              </form>
              {messageError && <p className="mt-2 text-xs text-red-700">{messageError}</p>}
              {supabaseConfigured && !ready && <p className="mt-2 text-xs text-slate-500">Syncing your coach thread…</p>}
            </CardContent>
          </Card>
        </section>
      )}

      {syncError && workspace !== "coach" && (
        <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">{syncError}</p>
      )}

      {modal === "plates" && (
        <Modal onClose={() => setModal(null)} title="Warm-up ramp & plate calculator">
          <p className="mb-5 text-sm leading-6 text-slate-600">Build toward your first working set with a few smooth ramp-up sets. Plate math assumes a standard 20 kg bar and matching plates on each side.</p>
          <label className="mb-2 block text-sm font-semibold" htmlFor="target-load">Working weight (kg)</label>
          <Input id="target-load" max="500" min="20" onChange={(event) => setTargetWeight(Number(event.target.value))} step="2.5" type="number" value={targetWeight} />
          <div className="mt-4 space-y-2">
            {[0.4, 0.6, 0.8, 1].map((fraction, index) => {
              const load = Math.round((targetWeight * fraction) / 2.5) * 2.5;
              return <div className="flex items-center justify-between rounded-xl bg-[#faf9f6] p-3" key={fraction}><span className="text-sm font-medium">{["Ramp 1", "Ramp 2", "Ramp 3", "Working set"][index]} · {load} kg</span><span className="text-xs text-slate-500">{index === 0 ? "5 reps" : index === 1 ? "3 reps" : index === 2 ? "2 reps" : "Work sets"}</span></div>;
            })}
          </div>
          <div className="mt-5 rounded-2xl border border-[#0f766e]/20 bg-[#e8f3f0] p-4">
            <p className="font-bold text-[#115e59]">Per side at {targetWeight} kg</p>
            <p className="mt-2 text-sm text-[#315d58]">{targetWeight < 20 ? "A 20 kg bar is heavier than this target; use a lighter training bar." : plateBreakdown(targetWeight).length ? plateBreakdown(targetWeight).map(({ plate, count }) => `${count} × ${plate} kg`).join(" + ") : "No plates needed — bar only."}</p>
            <p className="mt-2 text-xs text-[#315d58]">Always use collars and check the plates are secured.</p>
          </div>
        </Modal>
      )}

      {modal === "grocery" && (
        <Modal onClose={() => setModal(null)} title="Smart weekly grocery list">
          <p className="mb-5 text-sm text-slate-500">A balanced starter list based on your {dietStyle.toLowerCase()} week.</p>
          <div className="space-y-4">
            {Object.entries(groceryCategories).map(([category, items]) => (
              <section key={category}>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#0f766e]">{category}</h3>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {items.map((item) => <li className="flex items-center gap-2 rounded-lg bg-[#faf9f6] p-2.5 text-sm" key={item}><span className="size-4 rounded border border-slate-300 bg-white" />{item}</li>)}
                </ul>
              </section>
            ))}
          </div>
          <Button className="mt-5 w-full rounded-xl bg-[#0f766e] text-white hover:bg-[#115e59]" onClick={() => void copyGroceryList()} type="button">
            {syncError === "Weekly grocery list copied." ? <Check className="size-4" /> : <Clipboard className="size-4" />}
            {syncError === "Weekly grocery list copied." ? "Copied to clipboard" : "Copy grocery list"}
          </Button>
          {syncError.startsWith("Clipboard") && <p className="mt-2 text-sm text-red-700">{syncError}</p>}
        </Modal>
      )}

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 text-xs text-slate-500">
        <span className="flex items-center gap-2"><Sparkles className="size-3.5 text-[#0f766e]" /> {portalConfig.focusBadge} · {portalConfig.proteinGrams}g protein target</span>
        <Link className="font-semibold text-[#0f766e] hover:underline" href={`/portal/${gymSlug}/onboarding`}>Update your training profile <ArrowRight className="inline size-3.5" /></Link>
      </div>
    </main>
  );
}
