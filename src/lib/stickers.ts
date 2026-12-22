import { desc, eq } from "drizzle-orm";
import { revalidateTag, unstable_cache } from "next/cache";
import { db } from "@/db";
import { stickers } from "@/db/schema";
import type { WallKind, WallSticker } from "@/components/p2p/wall-rules";

/** DB qatorini klientga ketadigan shaklga keltiradi. */
export function toWall(row: typeof stickers.$inferSelect): WallSticker {
  return {
    id: row.id,
    kind: row.kind as WallKind,
    note: row.note,
    name: row.name,
    x: row.x,
    y: row.y,
    rot: row.rot,
    approved: row.approved,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Tasdiqlangan stikerlar (eng yangilari). Migratsiya hali qo'llanmagan bo'lsa
 * (`stickers` jadvali yo'q) — `null`: devor "tez orada" holatida ko'rinadi,
 * sahifa esa yiqilmaydi.
 */
async function readApproved(limit: number): Promise<WallSticker[] | null> {
  try {
    const rows = await db
      .select()
      .from(stickers)
      .where(eq(stickers.approved, true))
      .orderBy(desc(stickers.createdAt))
      .limit(limit)
      .all();
    return rows.map(toWall);
  } catch {
    return null;
  }
}

export const WALL_TAG = "wall-stickers";

/**
 * Keshlangan: har bir tashrifda bazaga bormaydi. Admin tasdiqlasa/o'chirsa
 * `refreshWall()` keshni darhol yangilaydi; aks holda 5 daqiqada bir.
 */
const cachedApproved = unstable_cache(readApproved, ["wall-stickers-v1"], { revalidate: 300, tags: [WALL_TAG] });

export function approvedStickers(limit = 80): Promise<WallSticker[] | null> {
  return cachedApproved(limit);
}

export function refreshWall() {
  revalidateTag(WALL_TAG, { expire: 0 });
}
