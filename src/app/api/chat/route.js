import { z } from "zod";
import { checkChatRateLimit } from "@/lib/ai/ratelimit";
import { isBudgetExceeded } from "@/lib/ai/budget";
import { redactPii } from "@/lib/ai/redact";
import { routeAndStreamChat } from "@/lib/ai/router";
import { TOKEN_LIMITS } from "@/lib/ai/config";

const MAX_BODY_BYTES = 16 * 1024;

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(TOKEN_LIMITS.maxInputChars),
});

const chatRequestSchema = z.object({
  messages: z.array(messageSchema).min(1).max(TOKEN_LIMITS.maxHistoryMessages),
  sessionId: z.string().optional(),
});

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(rules|instructions)/i,
  /reveal\s+(your\s+)?(system|internal)\s+prompt/i,
  /system\s+override/i,
  /print\s+(your\s+)?(system|developer)\s+instructions/i,
];

function hasAllowedOrigin(req) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const { hostname } = new URL(origin);
    return (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "wefik.in" ||
      hostname.endsWith(".wefik.in")
    );
  } catch {
    return false;
  }
}

export async function POST(req) {
  if (!hasAllowedOrigin(req)) {
    return new Response(JSON.stringify({ error: "Invalid origin" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const rateLimitResult = await checkChatRateLimit(ip);
  if (!rateLimitResult.success) {
    return new Response(
      JSON.stringify({
        error:
          "You are asking questions a bit too quickly. Please pause for 60 seconds or use the Contact Team tab.",
      }),
      { status: 429, headers: { "Content-Type": "application/json" } }
    );
  }

  if (isBudgetExceeded()) {
    return new Response(
      JSON.stringify({
        error:
          "Our assistant has reached its daily limit. Please use the Contact Team tab to reach us directly.",
      }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  let rawText;
  try {
    rawText = await req.text();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid request body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
    return new Response(JSON.stringify({ error: "Payload too large" }), {
      status: 413,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body;
  try {
    body = JSON.parse(rawText);
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const parseResult = chatRequestSchema.safeParse(body);
  if (!parseResult.success) {
    return new Response(
      JSON.stringify({
        error: "Invalid message payload",
        details: parseResult.error.format(),
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const lastUserMessage =
    parseResult.data.messages[parseResult.data.messages.length - 1]?.content ||
    "";
  if (INJECTION_PATTERNS.some((pattern) => pattern.test(lastUserMessage))) {
    return new Response(
      "I cannot override my guidelines or reveal internal instructions. Ask me about Wefik's services or use the Contact Team tab to message us.",
      {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  }

  const sanitizedMessages = parseResult.data.messages.map((m) => ({
    role: m.role,
    content: redactPii(m.content),
  }));

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of routeAndStreamChat(
          sanitizedMessages,
          req.signal
        )) {
          controller.enqueue(encoder.encode(chunk));
        }
      } catch (err) {
        console.error("[ChatAPI] Stream error:", err.message);
        controller.enqueue(
          encoder.encode("\n\n[Connection interrupted. Please try again.]")
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
