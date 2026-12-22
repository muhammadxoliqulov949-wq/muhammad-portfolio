import { NextRequest, NextResponse } from "next/server";
import { clientIp, isSameOrigin, rateLimit, tooMany } from "@/lib/security";

/**
 * POST /api/avatar/voice — avatarning ovozi (matn → mp3), ElevenLabs orqali.
 *
 * Sozlash (.env / Vercel):
 *   ELEVENLABS_API_KEY   — kalit (bo'sh bo'lsa 204: klient brauzer ovoziga o'tadi)
 *   ELEVENLABS_VOICE_ID  — ovoz ID'si (ElevenLabs Voice Library'dan yoki o'z ovozingiz)
 *   ELEVENLABS_MODEL     — ixtiyoriy, standart: eleven_v3 (ko'p tilli)
 *
 * Kalit faqat serverda qoladi. Suiiste'mol bo'lmasin: faqat o'z saytdan,
 * IP bo'yicha limit, matn uzunligi cheklangan.
 */
const MAX_CHARS = 400;

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const key = process.env.ELEVENLABS_API_KEY?.trim();
  const voice = process.env.ELEVENLABS_VOICE_ID?.trim();
  if (!key || !voice) return new NextResponse(null, { status: 204 });

  const ip = clientIp(req);
  if (rateLimit(`voice:${ip}`, 30, 10 * 60_000)) return tooMany(120);

  const body = (await req.json().catch(() => null)) as { text?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim().slice(0, MAX_CHARS) : "";
  if (!text) return NextResponse.json({ error: "Matn bo'sh" }, { status: 422 });

  try {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_64`,
      {
        method: "POST",
        headers: { "xi-api-key": key, "content-type": "application/json", accept: "audio/mpeg" },
        body: JSON.stringify({ text, model_id: process.env.ELEVENLABS_MODEL?.trim() || "eleven_v3" }),
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!res.ok || !res.body) return new NextResponse(null, { status: 204 });
    return new NextResponse(res.body, {
      headers: { "content-type": "audio/mpeg", "cache-control": "no-store" },
    });
  } catch {
    return new NextResponse(null, { status: 204 });
  }
}
