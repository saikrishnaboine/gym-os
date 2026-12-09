import { z } from "zod";

import { isSupabaseConfigured } from "@/lib/staff-access";
import { createClient } from "@/lib/supabase/server";

const GymSlugSchema = z.string().regex(/^[a-z0-9-]{1,80}$/);
const MessageSchema = z.object({
  gymSlug: GymSlugSchema,
  body: z.string().trim().min(1).max(1000),
  memberUserId: z.string().uuid().optional(),
});

function messageDto(message: {
  id: string;
  user_id: string;
  sender_role: "owner" | "coach" | "member";
  body: string;
  created_at: string;
}) {
  return {
    id: message.id,
    memberId: message.user_id,
    senderRole: message.sender_role,
    body: message.body,
    sentAt: message.created_at,
  };
}

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Coach messaging is available in demo mode locally." }, { status: 503 });
  }
  const { searchParams } = new URL(request.url);
  const gymSlug = GymSlugSchema.safeParse(searchParams.get("gymSlug"));
  const requestedMember = searchParams.get("memberUserId");
  if (!gymSlug.success) {
    return Response.json({ error: "A valid club is required." }, { status: 400 });
  }
  if (requestedMember && !z.string().uuid().safeParse(requestedMember).success) {
    return Response.json({ error: "A valid member thread is required." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return Response.json({ error: "Sign in to access coach messages." }, { status: 401 });
  }

  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .select("id")
    .eq("slug", gymSlug.data)
    .maybeSingle();
  if (tenantError) {
    return Response.json({ error: "Could not load this club." }, { status: 500 });
  }
  if (!tenant) {
    return Response.json({ error: "Club not found." }, { status: 404 });
  }

  const { data: membership, error: membershipError } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("tenant_id", tenant.id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (membershipError) {
    return Response.json({ error: "Could not verify your club membership." }, { status: 500 });
  }
  if (!membership) {
    return Response.json({ error: "You are not a member of this club." }, { status: 403 });
  }
  if (
    requestedMember &&
    requestedMember !== user.id &&
    membership.role !== "owner" &&
    membership.role !== "coach"
  ) {
    return Response.json({ error: "You can only view your own coach thread." }, { status: 403 });
  }

  let query = supabase
    .from("portal_messages")
    .select("id, user_id, sender_role, body, created_at")
    .eq("tenant_id", tenant.id)
    .order("created_at", { ascending: true })
    .limit(200);
  if (requestedMember) {
    query = query.eq("user_id", requestedMember);
  } else if (membership.role !== "owner" && membership.role !== "coach") {
    query = query.eq("user_id", user.id);
  }
  const { data: messages, error: messageError } = await query;
  if (messageError) {
    return Response.json({ error: "Could not load coach messages." }, { status: 500 });
  }

  return Response.json({ messages: (messages ?? []).map(messageDto) });
}

export async function POST(request: Request) {
  const parsed = MessageSchema.safeParse(await request.json());
  if (!parsed.success) {
    return Response.json({ error: "Enter a message of up to 1,000 characters." }, { status: 400 });
  }
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Supabase messaging is not configured." }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return Response.json({ error: "Sign in to send a coach message." }, { status: 401 });
  }

  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .select("id")
    .eq("slug", parsed.data.gymSlug)
    .maybeSingle();
  if (tenantError) {
    return Response.json({ error: "Could not load this club." }, { status: 500 });
  }
  if (!tenant) {
    return Response.json({ error: "Club not found." }, { status: 404 });
  }

  const { data: membership, error: membershipError } = await supabase
    .from("tenant_memberships")
    .select("role")
    .eq("tenant_id", tenant.id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (membershipError) {
    return Response.json({ error: "Could not verify your club membership." }, { status: 500 });
  }
  if (!membership) {
    return Response.json({ error: "You are not a member of this club." }, { status: 403 });
  }

  const isStaff = membership.role === "owner" || membership.role === "coach";
  const memberUserId = isStaff ? parsed.data.memberUserId : user.id;
  if (!memberUserId) {
    return Response.json({ error: "Choose a member thread to reply to." }, { status: 400 });
  }
  if (isStaff && !parsed.data.memberUserId) {
    return Response.json({ error: "Choose a member thread to reply to." }, { status: 400 });
  }

  const { data: message, error: insertError } = await supabase
    .from("portal_messages")
    .insert({
      tenant_id: tenant.id,
      user_id: memberUserId,
      sender_user_id: user.id,
      sender_role: membership.role,
      body: parsed.data.body,
    })
    .select("id, user_id, sender_role, body, created_at")
    .single();
  if (insertError) {
    return Response.json({ error: "Could not send this message." }, { status: 500 });
  }

  return Response.json({ message: messageDto(message) }, { status: 201 });
}
