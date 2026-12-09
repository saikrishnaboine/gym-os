# Adaptive AI Gym OS

Adaptive AI Gym OS is a multi-tenant, B2B2C training operations platform for
gyms and their members. A gym owner receives a branded member experience and
retention command center, while members receive AI-hydrated onboarding,
personalized training plans, live workout logging, and injury-aware exercise
substitutions.

The demo is designed to work without login or external credentials: Recruiter
Demo Mode uses httpOnly session cookies and realistic seeded data when Supabase
or OpenAI configuration is unavailable.

## Executive overview

The system separates two audiences behind a gym-specific route:

- `/portal/[gymSlug]` is the member experience.
- `/portal/[gymSlug]/admin` is the gym owner's command center.

This B2B2C model gives every gym a tenant identity, brand color, members,
workout plans, logs, memories, and owner-facing risk signals. Supabase enforces
tenant and user isolation, so member data cannot cross gym or account boundaries.

Core product flows include:

- A 60-second AI onboarding conversation.
- Generated member portal widgets and macro targets.
- A personalized multi-day workout split.
- Live set logging with a built-in rest timer.
- Progressive-overload recommendations for every exercise.
- Pain-aware AI exercise swaps backed by semantic injury memory.
- Owner retention metrics and personalized AI check-ins.

## Engineering systems

### 1. Multi-tenant PostgreSQL and Row-Level Security

Supabase PostgreSQL stores the tenant, membership, member, workout, log, and
memory data in `supabase/migrations/001_init_schema.sql`.

Key safeguards include:

- `tenant_id` on all tenant-owned records.
- `user_id` on member-owned records.
- Custom `tenant_role` and `fitness_goal` enums.
- A tenant membership helper for ownership and coach role checks.
- Enabled and forced Row-Level Security on all core tables.
- Explicit select, insert, update, and delete policies for members and staff.
- Public, read-only tenant lookup for white-label gym pages.

The schema is designed so application behavior and database authorization both
enforce isolation.

### 2. Structured AI UI hydration

The onboarding API uses the Vercel AI SDK `generateObject` API with OpenAI
`gpt-4o-mini` and strict Zod schemas.

It generates:

- A `MemberPortalConfig` containing a headline, coach note, macro targets,
  focus badge, and a selected set of dashboard widgets.
- A `MesocyclePlan` containing the split name and daily exercise prescriptions.

The result is persisted in `member_profiles.portal_config` and
`workout_plans.schedule_json`. The portal reads those structures and dynamically
renders only the selected widgets and weekly workout split.

Missing or placeholder OpenAI credentials activate a deterministic fallback
generator instead of failing the product flow.

### 3. Progressive overload auto-regulation

`src/lib/workout-engine/autoregulate.ts` applies deterministic rules after set
logging:

- Hit or exceed the target rep maximum at RPE <= 8.0: add 2.5 kg.
- Isolation or upper-body accessories: add 1.25 kg.
- RPE >= 9.5 or reps below the target minimum: maintain load or deload 5%.
- Flagged joint pain: mark the exercise for biomechanical substitution.

The live workout screen previews next-session targets before the log is saved,
then the server route persists the workout and returns the final targets.

### 4. pgvector injury memory and exercise swapping

The system uses `pgvector` and the `text-embedding-3-small` embedding model for
semantic injury context.

- `member_memories.embedding` is a 1536-dimensional vector.
- An HNSW cosine-similarity index supports memory retrieval.
- `/api/ai/swap-exercise` retrieves similar injury observations.
- The route stores the new pain note and requests a structured replacement
  movement through `generateObject`.
- The replacement is persisted in the active workout plan or demo cookie.

The embedded workout UI lets a member flag pain, describe the symptom, and
request an immediate joint-friendly substitution. If OpenAI or Supabase is
unavailable, deterministic embedding and exercise-swap fallbacks keep the demo
functional.

### 5. Gym owner churn-risk check-ins

The owner command center combines:

- Active member count.
- Seven-day adherence rate.
- At-risk churn alerts.
- Logged AI exercise swaps.
- Member goal, workout recency, adherence, risk level, and injury context.

The `owner-checkin` route generates a personalized subject, SMS check-in, and
coach action note from the member's goal, last workout date, and injury
memories. Owners can draft and copy each message in one click.

## Technology stack

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS 4
- Shadcn UI and Base UI
- Supabase Auth, PostgreSQL, SSR, and pgvector
- Vercel AI SDK
- OpenAI `gpt-4o-mini` and `text-embedding-3-small`
- Zod

## Project structure

```text
src/app/
  page.tsx                                  Landing page
  portal/[gymSlug]/                       Member and owner routes
    page.tsx                               Dynamic AI dashboard
    onboarding/page.tsx                    60-second onboarding wizard
    workout/[dayIndex]/page.tsx           Live workout logger
    admin/page.tsx                         Gym owner command center
  api/
    ai/onboard/route.ts                    Onboarding generation
    ai/swap-exercise/route.ts              Injury-aware swaps
    ai/owner-checkin/route.ts              Retention check-ins
    workouts/log/route.ts                  Workout persistence

src/lib/
  ai/schemas.ts                            Zod AI contracts
  ai/memory.ts                             Embedding and memory helpers
  workout-engine/autoregulate.ts           Progressive overload rules
  supabase/client.ts                       Browser Supabase client
  supabase/server.ts                       Server Supabase client

supabase/
  migrations/001_init_schema.sql           Database schema and RLS
  seed.sql                                 Apex Performance Club seed
```

## Local setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy the example file:

```bash
cp .env.example .env.local
```

Set the available values:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
OPENAI_API_KEY=your-openai-api-key
```

Either Supabase public key variable is supported. The app will use
`NEXT_PUBLIC_SUPABASE_ANON_KEY` when present, otherwise
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

For Recruiter Demo Mode, leave Supabase and OpenAI values unset or use the
placeholder values. The app remains interactive with deterministic fallbacks.

### 3. Apply the database migration

With the Supabase CLI and a local or hosted project linked:

```bash
supabase db reset
```

To apply migrations without resetting existing local data:

```bash
supabase migration up
```

Alternatively, run the contents of these files in the Supabase SQL editor:

1. `supabase/migrations/001_init_schema.sql`
2. `supabase/seed.sql`

The seed creates Apex Performance Club:

- Name: `Apex Performance Club`
- Slug: `apex-performance`
- Primary color: `#2563eb`

### 4. Start development

```bash
npm run dev
```

Open `http://localhost:3000`.

## Recruiter Demo Mode walkthrough

1. Open `http://localhost:3000`.
2. Select **Launch Demo Portal**.
3. Open `/portal/apex-performance/onboarding`.
4. Complete the 60-second wizard with a goal, training frequency, experience,
   equipment, and optional limitations.
5. Return to the member portal to see:
   - AI-selected dashboard widgets.
   - Personalized macro targets.
   - A generated weekly workout split.
   - The Apex Performance Club brand color.
6. Open any workout day to test live set logging.
7. Enter weight, reps, and RPE, complete sets, and observe next-week
   auto-regulation targets.
8. Enable **Flag joint pain / request swap**, describe a symptom, and select
   **Swap Exercise with AI** to view a safe substitution and rationale.
9. Open `/portal/apex-performance/admin`.
10. Review KPI cards and the rich member churn-risk roster.
11. Draft an AI check-in for an at-risk member and copy the message.

Without login, demo state is stored in httpOnly cookies. With Supabase
configuration and an authenticated user, onboarding, plans, logs, and injury
memories are persisted against the user's tenant.

## Validation

```bash
npm run lint
npm run build
npm run dev
```
