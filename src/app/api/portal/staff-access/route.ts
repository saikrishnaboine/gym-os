import { z } from "zod";
import { cookies } from "next/headers";

import {
  createDemoStaffToken,
  demoStaffCookieName,
  isSupabaseConfigured,
  verifyDemoPin,
} from "@/lib/staff-access";

const AccessSchema = z.object({
  gymSlug: z.string().regex(/^[a-z0-9-]{1,80}$/),
  pin: z.string().length(4),
});

export async function POST(request: Request) {
  const parsed = AccessSchema.safeParse(await request.json());
  if (!parsed.success) {
    return Response.json({ error: "Enter a valid four-digit PIN." }, { status: 400 });
  }
  if (isSupabaseConfigured()) {
    return Response.json(
      { error: "Use a Supabase owner or coach account to access staff tools." },
      { status: 403 },
    );
  }
  if (!verifyDemoPin(parsed.data.pin)) {
    return Response.json({ error: "That PIN is not valid." }, { status: 401 });
  }

  const cookieStore = await cookies();
  cookieStore.set(
    demoStaffCookieName,
    createDemoStaffToken(parsed.data.gymSlug),
    {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    },
  );
  return Response.json({ ok: true });
}
