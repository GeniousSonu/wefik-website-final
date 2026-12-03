import { z } from "zod";
import { resend } from "@/lib/resend";
import { checkSupportRateLimit } from "@/lib/ai/ratelimit";

const MAX_BODY_BYTES = 16 * 1024;

const supportSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(5).max(2000),
  hp_website: z.string().max(200).optional(),
});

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
  const rateLimitResult = await checkSupportRateLimit(ip);
  if (!rateLimitResult.success) {
    return new Response(
      JSON.stringify({
        error: "Too many support requests. Please wait a minute and try again.",
      }),
      { status: 429, headers: { "Content-Type": "application/json" } }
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

  const parseResult = supportSchema.safeParse(body);
  if (!parseResult.success) {
    return new Response(
      JSON.stringify({
        error: "Validation failed",
        details: parseResult.error.format(),
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const { name, email, message, hp_website } = parseResult.data;

  if (hp_website && hp_website.trim().length > 0) {
    return new Response(
      JSON.stringify({ success: true, message: "Inquiry received." }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  const notificationEmail = process.env.SUPPORT_NOTIFICATION_EMAIL;
  if (!notificationEmail || !process.env.RESEND_API_KEY) {
    return new Response(
      JSON.stringify({
        error: "Support email service unavailable.",
      }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  try {
    await resend.emails.send({
      from: "Wefik Support Bot <onboarding@resend.dev>",
      to: notificationEmail,
      reply_to: email,
      subject: `New Support Lead from ${name}`,
      text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
    });

    return new Response(
      JSON.stringify({
        success: true,
        message: "Message sent. We will reply to your email within 24 hours.",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("[Support] Error sending email:", err.message);
    return new Response(
      JSON.stringify({
        error: "Failed to dispatch email right now. Please try again later.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
