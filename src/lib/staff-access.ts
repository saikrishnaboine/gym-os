import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";

const staffCookieName = "gym-os-demo-staff";
const demoPin = "2026";
const demoSecret =
  process.env.GYM_OS_DEMO_SECRET || "axon-fit-recruiter-demo-only";

export function isSupabaseConfigured() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )?.trim();
  return Boolean(
    url &&
      key &&
      !/your[-_](?:project|anon|publishable)/i.test(`${url} ${key}`),
  );
}

function signature(value: string) {
  return createHmac("sha256", demoSecret).update(value).digest("hex");
}

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

export function verifyDemoStaffToken(token: string | undefined, gymSlug: string) {
  if (!token) return false;
  const [expiresAt, submittedSignature, extra] = token.split(".");
  if (!expiresAt || !submittedSignature || extra) return false;
  const expiry = Number(expiresAt);
  if (!Number.isSafeInteger(expiry) || expiry <= Date.now()) return false;
  return safeEqual(submittedSignature, signature(`${gymSlug}.${expiry}`));
}

export function createDemoStaffToken(gymSlug: string) {
  const expiresAt = Date.now() + 1000 * 60 * 60 * 12;
  return `${expiresAt}.${signature(`${gymSlug}.${expiresAt}`)}`;
}

export async function verifyGymStaffAccess(gymSlug: string) {
  if (!isSupabaseConfigured()) {
    const cookieStore = await cookies();
    return {
      allowed: verifyDemoStaffToken(
        cookieStore.get(staffCookieName)?.value,
        gymSlug,
      ),
      mode: "demo" as const,
      error: null,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) {
    return { allowed: false, mode: "supabase" as const, error: userError.message };
  }
  if (!user) {
    return { allowed: false, mode: "supabase" as const, error: null };
  }

  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .select("id")
    .eq("slug", gymSlug)
    .maybeSingle();
  if (tenantError) {
    return { allowed: false, mode: "supabase" as const, error: tenantError.message };
  }
  if (!tenant) {
    return { allowed: false, mode: "supabase" as const, error: null };
  }

  const { data: membership, error: membershipError } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("tenant_id", tenant.id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (membershipError) {
    return {
      allowed: false,
      mode: "supabase" as const,
      error: membershipError.message,
    };
  }

  return {
    allowed: membership?.role === "owner" || membership?.role === "coach",
    mode: "supabase" as const,
    error: null,
  };
}

export function verifyDemoPin(pin: string) {
  return safeEqual(pin, demoPin);
}

export const demoStaffCookieName = staffCookieName;
