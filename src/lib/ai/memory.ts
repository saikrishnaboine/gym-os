import OpenAI from "openai";
import { cookies } from "next/headers";

import { createClient } from "@/lib/supabase/server";

export type InjuryMemory = {
  id?: string;
  tenantId: string;
  userId: string;
  content: string;
  embedding: number[];
  createdAt?: string;
};

function deterministicEmbedding(text: string) {
  const vector = new Array<number>(1536).fill(0);
  let seed = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    seed ^= text.charCodeAt(index);
    seed = Math.imul(seed, 16777619);
  }
  for (let index = 0; index < vector.length; index += 1) {
    seed = Math.imul(seed ^ index, 16777619);
    vector[index] = ((seed >>> 0) % 1000) / 1000 - 0.5;
  }
  const magnitude = Math.sqrt(
    vector.reduce((sum, value) => sum + value * value, 0),
  );
  return vector.map((value) => value / magnitude);
}

export async function generateEmbedding(content: string) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "your_openai_api_key_here") {
    return deterministicEmbedding(content);
  }

  const openai = new OpenAI({ apiKey });
  const response = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: content,
  });
  return response.data[0].embedding;
}

function cosineSimilarity(left: number[], right: number[]) {
  if (!left.length || left.length !== right.length) return -1;
  let dot = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftMagnitude += left[index] * left[index];
    rightMagnitude += right[index] * right[index];
  }
  if (!leftMagnitude || !rightMagnitude) return -1;
  return dot / (Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude));
}

export async function storeInjuryMemory(input: {
  gymSlug: string;
  content: string;
  embedding: number[];
}) {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  ) {
    const cookieStore = await cookies();
    const existing = cookieStore.get("gym-os-injury-memories")?.value;
    let memories: Array<{ gymSlug: string; content: string; embedding: number[] }> =
      [];
    if (existing) {
      try {
        const parsed = JSON.parse(existing);
        if (Array.isArray(parsed)) memories = parsed;
      } catch {
        memories = [];
      }
    }
    cookieStore.set(
      "gym-os-injury-memories",
      JSON.stringify([
        ...memories.slice(-19),
        { gymSlug: input.gymSlug, content: input.content, embedding: input.embedding },
      ]),
      {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      },
    );
    return { stored: true, memory: { content: input.content } };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { stored: false, memory: null };

    const { data: tenant } = await supabase
      .from("tenants")
      .select("id")
      .eq("slug", input.gymSlug)
      .maybeSingle();
    if (!tenant) return { stored: false, memory: null };

    const { data, error } = await supabase
      .from("member_memories")
      .insert({
        tenant_id: tenant.id,
        user_id: user.id,
        content: input.content,
        embedding: input.embedding,
        metadata: { memory_type: "injury" },
      })
      .select("id, tenant_id, user_id, content, embedding, created_at")
      .single();

    if (error) return { stored: false, memory: null };
    return { stored: true, memory: data };
  } catch {
    return { stored: false, memory: null };
  }
}

export async function queryInjuryMemories(input: {
  gymSlug: string;
  queryEmbedding: number[];
  limit?: number;
}) {
  let supersededByDemo = false;
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  ) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: tenant } = await supabase
          .from("tenants")
          .select("id")
          .eq("slug", input.gymSlug)
          .maybeSingle();
        if (tenant) {
          const { data } = await supabase
            .from("member_memories")
            .select("id, tenant_id, user_id, content, embedding, created_at")
            .eq("tenant_id", tenant.id)
            .eq("user_id", user.id)
            .not("embedding", "is", null)
            .limit(100);

          const ranked =
            data?.map((memory) => ({
              id: memory.id,
              tenantId: memory.tenant_id,
              userId: memory.user_id,
              content: memory.content,
              embedding:
                typeof memory.embedding === "string"
                  ? memory.embedding
                      .replace(/[\[\]]/g, "")
                      .split(",")
                      .map(Number)
                  : memory.embedding,
              createdAt: memory.created_at,
            })) ?? [];

          return ranked
            .map((memory) => ({
              ...memory,
              score: cosineSimilarity(
                input.queryEmbedding,
                memory.embedding as number[],
              ),
            }))
            .sort((left, right) => right.score - left.score)
            .slice(0, input.limit ?? 3);
        }
      }
      supersededByDemo = true;
    } catch {
      supersededByDemo = true;
    }
  } else {
    supersededByDemo = true;
  }

  if (!supersededByDemo) return [];

  const cookieStore = await cookies();
  const existing = cookieStore.get("gym-os-injury-memories")?.value;
  if (!existing) return [];
  try {
    const memories = JSON.parse(existing);
    if (!Array.isArray(memories)) return [];
    return memories
      .filter((memory) => memory.gymSlug === input.gymSlug)
      .map((memory) => ({
        tenantId: "",
        userId: "",
        content: memory.content,
        embedding: memory.embedding as number[],
        score: cosineSimilarity(input.queryEmbedding, memory.embedding as number[]),
      }))
      .sort((left, right) => right.score - left.score)
      .slice(0, input.limit ?? 3);
  } catch {
    return [];
  }
}
