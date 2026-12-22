import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { stickers } from "@/db/schema";
import { requireAdmin } from "@/lib/security";
import { refreshWall, toWall } from "@/lib/stickers";

type Ctx = { params: Promise<{ id: string }> };

const parseId = async (ctx: Ctx): Promise<number | null> => {
  const n = Number((await ctx.params).id);
  return Number.isInteger(n) && n > 0 ? n : null;
};

/** PATCH /api/stickers/:id — { approved: boolean } (admin) */
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  const id = await parseId(ctx);
  if (!id) return NextResponse.json({ error: "Noto'g'ri ID" }, { status: 400 });

  const body = (await req.json().catch(() => null)) as { approved?: unknown } | null;
  if (!body || typeof body.approved !== "boolean") {
    return NextResponse.json({ error: "`approved` boolean bo'lishi kerak" }, { status: 400 });
  }
  const row = await db.update(stickers).set({ approved: body.approved }).where(eq(stickers.id, id)).returning().get();
  if (!row) return NextResponse.json({ error: "Stiker topilmadi" }, { status: 404 });
  refreshWall();
  return NextResponse.json(toWall(row));
}

/** DELETE /api/stickers/:id (admin) */
export async function DELETE(req: NextRequest, ctx: Ctx) {
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  const id = await parseId(ctx);
  if (!id) return NextResponse.json({ error: "Noto'g'ri ID" }, { status: 400 });

  const row = await db.delete(stickers).where(eq(stickers.id, id)).returning({ id: stickers.id }).get();
  if (!row) return NextResponse.json({ error: "Stiker topilmadi" }, { status: 404 });
  refreshWall();
  return NextResponse.json({ ok: true });
}
