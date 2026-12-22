import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { stickers } from "@/db/schema";
import { stickerSchema } from "@/components/p2p/wall-rules";
import { fieldErrors } from "@/lib/schemas";
import { clientIp, isSameOrigin, rateLimit, requireAdmin, tooMany } from "@/lib/security";
import { approvedStickers, toWall } from "@/lib/stickers";

const UNAVAILABLE = () =>
  NextResponse.json({ error: "Devor hali ochilmagan" }, { status: 503, headers: { "cache-control": "no-store" } });

/**
 * GET /api/stickers         — tasdiqlangan stikerlar (ochiq)
 * GET /api/stickers?all=1   — hammasi, tasdiqlanmaganlari bilan (faqat admin)
 */
export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.get("all") === "1") {
    const auth = await requireAdmin(req);
    if (auth instanceof NextResponse) return auth;
    try {
      const rows = await db.select().from(stickers).orderBy(desc(stickers.createdAt)).limit(300).all();
      return NextResponse.json(rows.map(toWall), { headers: { "cache-control": "no-store" } });
    } catch {
      return UNAVAILABLE();
    }
  }
  const list = await approvedStickers();
  if (!list) return UNAVAILABLE();
  return NextResponse.json(list, { headers: { "cache-control": "no-store" } });
}

/**
 * POST /api/stickers — mehmon stiker qoldiradi.
 *
 * Himoya: bir manbalik tekshiruvi, JSON talabi, IP bo'yicha rate limit
 * (10 daqiqada 3 ta), honeypot, qat'iy zod sxema (stiker turi — faqat
 * ro'yxatdan, izoh — 40 belgi). Saqlangan stiker `approved=false`:
 * admin tasdiqlamaguncha boshqalarga ko'rinmaydi.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "Manba tekshiruvi muvaffaqiyatsiz" }, { status: 403 });
  }
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) {
    return NextResponse.json({ error: "Content-Type: application/json bo'lishi kerak" }, { status: 415 });
  }
  const ip = clientIp(req);
  if (rateLimit(`sticker:${ip}`, 3, 10 * 60_000)) return tooMany(600);

  const body = await req.json().catch(() => null);
  const parsed = stickerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Stikerni tekshirib chiqing", fields: fieldErrors(parsed.error) }, { status: 422 });
  }
  const { website, ...data } = parsed.data;
  if (website) return NextResponse.json({ ok: true, pending: true }, { status: 201 });

  try {
    const row = await db
      .insert(stickers)
      .values({ ...data, approved: false, createdAt: new Date() })
      .returning()
      .get();
    return NextResponse.json({ ok: true, pending: true, sticker: toWall(row) }, { status: 201 });
  } catch {
    return UNAVAILABLE();
  }
}
