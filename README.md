# Axon Fit · Adaptive AI Gym OS

Axon Fit is the default white-label experience for this multi-tenant, B2B2C
training platform. Members get adaptive workouts, nutrition, progress tracking,
and coach communication; staff get a protected command center for the club.

The demo is designed to work without login or external credentials: Recruiter
Demo Mode uses httpOnly session cookies and realistic seeded data when Supabase
or OpenAI configuration is unavailable.

## Executive overview

The system separates two audiences behind a gym-specific route:

- `/portal/[gymSlug]` contains Workout & Plates, Diet & Grocery, Progress & PRs,
  and Book & Coach Chat workspaces.
- `/portal/[gymSlug]/admin` is the coach and owner command center.
- Club switching is available for Axon Fit, Kinetic Iron Lab, Valkyrie
  Athletics, and Custom Brand.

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
- Warm-up ramps, a 20 kg bar plate calculator, a Web Audio rest timer, and RPE
  logging.
- Nutrition styles, recipes, food logging, grocery lists, weigh-ins, and lift
  progression charts.
- PT/class bookings and a member-to-coach message thread.
- Staff floor schedules, coach replies, care follow-ups, renewals, and plan
  editing.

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
enforce isolation. Staff pages verify the Supabase session and club role before
loading admin data. Demo access is available only when Supabase is not
configured and uses a signed, httpOnly cookie.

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

### 5. Staff operations and coach messaging

The staff command center includes today's floor schedule, member-message
threads, priority care follow-ups, renewal reminders, and a plan/macro editor.
Messages are persisted in the tenant-scoped `portal_messages` table under RLS.
Recruiter demo messages sync between the member and staff views in the same
browser.

### 6. Gym owner churn-risk check-ins

The owner command center combines:

- Active member count.
- Seven-day adherence rate.
- At-risk churn alerts.
- Logged AI exercise swaps.
- Member goal, workout recency, adherence, risk level, and injury context.

The `owner-checkin` route generates a personalized subject, SMS check-in, and
coach action note from the member's goal, last workout date, and injury
memories. Staff can draft a personalized check-in in one click.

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
    portal/messages/route.ts               Role-checked coach inbox
    portal/staff-access/route.ts           Demo PIN session
    portal/coach-plan/route.ts              Staff-only plan updates

src/lib/
  ai/schemas.ts                            Zod AI contracts
  ai/memory.ts                             Embedding and memory helpers
  workout-engine/autoregulate.ts           Progressive overload rules
  brands.ts                                 White-label club themes
  supabase/client.ts                       Browser Supabase client
  supabase/server.ts                       Server Supabase client

supabase/
  migrations/001_init_schema.sql           Database schema and RLS
  migrations/002_axon_fit_portal.sql       Axon Fit branding and message RLS
  seed.sql                                 Axon Fit demo tenant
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
GYM_OS_DEMO_SECRET=use-a-long-random-secret
```

Either Supabase public key variable is supported. The app will use
`NEXT_PUBLIC_SUPABASE_ANON_KEY` when present, otherwise
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

For Recruiter Demo Mode, leave Supabase and OpenAI values unset or use the
placeholder values. `GYM_OS_DEMO_SECRET` is optional in local Recruiter Demo
Mode; set a unique random value for a deployed demo instance. The app remains
interactive with deterministic fallbacks.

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
2. `supabase/migrations/002_axon_fit_portal.sql`
3. `supabase/seed.sql`

The seed creates Axon Fit:

- Name: `Axon Fit`
- Slug: `axon-fit`
- Primary color: `#0f766e`

### 4. Start development

```bash
npm run dev
```

Open `http://localhost:3000`.

## Recruiter Demo Mode walkthrough

1. Open `http://localhost:3000`.
2. Select **Enter Axon Fit**.
3. Use the four member workspaces immediately, or open
   `/portal/axon-fit/onboarding`.
4. Complete the 60-second wizard with a goal, training frequency, experience,
   equipment, and optional limitations.
5. Return to the member portal to see:
   - AI-selected dashboard widgets.
   - Personalized macro targets.
   - A generated weekly workout split.
   - The Axon Fit brand color.
6. Open **Workout & Plates** and choose a training day. Start a session to test
   live set logging, RPE, the rest timer chime, warm-up ramp, and plate math.
7. Enter weight, reps, and RPE, complete sets, and observe next-week
   auto-regulation targets.
8. Enable **Flag joint pain / request swap**, describe a symptom, and select
   **Swap Exercise with AI** to view a safe substitution and rationale.
9. Use **Diet & Grocery**, **Progress & PRs**, and **Book & Coach Chat** to log
   meals, generate a shopping list, track weigh-ins, book a session, and message
   the coach.
10. Select **Staff Portal** and enter PIN `2026` to unlock the demo command
    center. PIN access is disabled when Supabase is configured.
11. Review the floor schedule, coach inbox, care cards, renewals, member roster,
    and plan/macro editor.

Without Supabase, onboarding and staff access use httpOnly cookies; workspace
demo activity uses browser storage so member and staff views share a demo
thread. With Supabase configured, staff routes require an authenticated
owner/coach membership. Authenticated messages are persisted to the
tenant-scoped `portal_messages` table under RLS.

## Validation

```bash
npm run lint
npm run build
npm run dev
```
