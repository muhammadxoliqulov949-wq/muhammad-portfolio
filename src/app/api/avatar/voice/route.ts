import { NextRequest, NextResponse } from "next/server";
import { clientIp, isSameOrigin, rateLimit, tooMany } from "@/lib/security";

/**
 * POST /api/avatar/voice — avatarning ovozi (matn → wav), Gemini TTS orqali.
 *
 * Sozlash (.env / Vercel):
 *   GEMINI_API_KEY     — kalit (bo'sh bo'lsa 204: klient brauzer ovoziga o'tadi)
 *   GEMINI_TTS_MODEL   — ixtiyoriy, standart: gemini-3.8-flash-tts (bepul tarifi bor)
 *   GEMINI_VOICE       — ixtiyoriy, standart: Puck (quvnoq ovoz)
 *
 * Kalit faqat serverda qoladi. Suiiste'mol bo'lmasin: faqat o'z saytdan,
 * IP bo'yicha limit, matn uzunligi cheklangan.
 */
const MAX_CHARS = 400;
const silent = () => new NextResponse(null, { status: 204 });

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return silent();

  const ip = clientIp(req);
  if (rateLimit(`voice:${ip}`, 30, 10 * 60_000)) return tooMany(120);

  const body = (await req.json().catch(() => null)) as { text?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim().slice(0, MAX_CHARS) : "";
  if (!text) return NextResponse.json({ error: "Matn bo'sh" }, { status: 422 });

  const model = process.env.GEMINI_TTS_MODEL?.trim() || "gemini-3.8-flash-tts";
  const voice = process.env.GEMINI_VOICE?.trim() || "Puck";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  // Hujjatdagi yangi shakl (voiceConfig.voice), rad etilsa — eski shakl (prebuiltVoiceConfig)
  const voiceConfigs = [{ voice }, { prebuiltVoiceConfig: { voiceName: voice } }];

  try {
    for (const voiceConfig of voiceConfigs) {
      const res = await fetch(url, {
        method: "POST",
        headers: { "x-goog-api-key": key, "content-type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text }] }],
          generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig } },
        }),
        signal: AbortSignal.timeout(20_000),
      });
      if (res.status === 400) continue;
      if (!res.ok) {
        if (res.status !== 401 && res.status !== 403) console.error("avatar voice", res.status);
        return silent();
      }
      const json = (await res.json()) as {
        candidates?: { content?: { parts?: { inlineData?: { data?: string } }[] } }[];
      };
      const b64 = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData?.data;
      if (!b64) return silent();
      return new NextResponse(new Uint8Array(toWav(Buffer.from(b64, "base64"))), {
        headers: { "content-type": "audio/wav", "cache-control": "no-store" },
      });
    }
    return silent();
  } catch {
    return silent();
  }
}

/** Gemini odatda tayyor WAV qaytaradi; sarlavhasiz PCM kelsa (24 kHz, mono, 16-bit) — WAV'ga o'raymiz. */
function toWav(bytes: Buffer): Buffer {
  if (bytes.subarray(0, 4).toString("ascii") === "RIFF") return bytes;
  const rate = 24_000;
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + bytes.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(bytes.length, 40);
  return Buffer.concat([h, bytes]);
}
