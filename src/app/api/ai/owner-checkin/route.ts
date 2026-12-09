import { openai } from "@ai-sdk/openai";
import { generateObject } from "ai";
import { z } from "zod";

import {
  CheckinMessageSchema,
  type CheckinMessage,
} from "@/lib/ai/schemas";

const CheckinRequestSchema = z.object({
  gymSlug: z.string().trim().min(1).max(100),
  memberName: z.string().trim().min(1).max(100),
  goal: z.string().trim().min(1).max(100),
  lastWorkoutDate: z.string().trim().min(1).max(100),
  injuryMemories: z.array(z.string().trim().min(1).max(500)).max(3),
});

function fallbackCheckin(
  request: z.infer<typeof CheckinRequestSchema>,
): CheckinMessage {
  const injuryText =
    request.injuryMemories.length > 0
      ? ` I also saw the note about ${request.injuryMemories.join(", ")}.`
      : "";
  return {
    subject: `Checking in on your ${request.goal} goal`,
    smsMessage: `Hi ${request.memberName}, just checking in on your ${request.goal} goal. Your last workout was ${request.lastWorkoutDate}.${injuryText} Are you ready for a quick plan adjustment or follow-up session? Reply here and we’ll get you moving safely.`,
    coachActionNote: `Review ${request.memberName}'s adherence and recent pain history, then schedule a 10-minute coaching follow-up.`,
  };
}

export async function POST(request: Request) {
  const parsed = CheckinRequestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return Response.json(
      { ok: false, error: "Invalid check-in request", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const payload = parsed.data;
  let checkin: CheckinMessage;
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey && apiKey !== "your_openai_api_key_here") {
    try {
      const generated = await generateObject({
        model: openai("gpt-4o-mini"),
        schema: CheckinMessageSchema,
        prompt: `Draft a warm, specific retention check-in for a gym member.
Gym: ${payload.gymSlug}
Member: ${payload.memberName}
Goal: ${payload.goal}
Last workout: ${payload.lastWorkoutDate}
Flagged injury memories: ${payload.injuryMemories.join(" | ") || "none"}
Keep the SMS under 160 words, reference the goal and last workout, acknowledge injuries safely, and give the coach one practical action.`,
      });
      checkin = generated.object;
    } catch (error) {
      console.error("[owner-checkin] OpenAI generation failed", error);
      checkin = fallbackCheckin(payload);
    }
  } else {
    checkin = fallbackCheckin(payload);
  }

  return Response.json({ ok: true, ...checkin });
}
