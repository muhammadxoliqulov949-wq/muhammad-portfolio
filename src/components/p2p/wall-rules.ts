import { z } from "zod";

/**
 * Stikerlar devori — klient va server bo'lishadigan qoidalar.
 * Stikerlar ro'yxati qat'iy: mehmon faqat shulardan tanlaydi (ixtiyoriy
 * rasm/matn emas), shuning uchun devorga nomaqbul tasvir tushmaydi.
 */
export const WALL_KINDS = {
  // Avatar emotsiyalari — asosiy stikerlar (rasm), emoji — admin/zaxira uchun
  smile: "🙂",
  laugh: "😆",
  wink: "😉",
  wow: "😮",
  think: "🤔",
  excited: "🤩",
  cool: "😎",
  determined: "😤",
  sleepy: "😴",
  angry: "😠",
  // Eski stikerlar (devorda qolganlari uchun)
  rocket: "🚀",
  heart: "❤️",
  fire: "🔥",
  star: "⭐",
  coffee: "☕",
  wave: "👋",
  ok: "👍",
  bug: "🐞",
  /** Faqat barcha yashirin stikerlarni topganlar uchun (UI'da ochiladi). */
  gold: "🏆",
} as const;

export type WallKind = keyof typeof WALL_KINDS;

/** Avatar yuzidan qilingan stikerlar (shaffof fonli rasm). */
export const FACE_STICKERS: Partial<Record<WallKind, string>> = {
  smile: "/avatar/face-smile.webp",
  laugh: "/avatar/face-laugh.webp",
  wink: "/avatar/face-wink.webp",
  wow: "/avatar/face-wow.webp",
  think: "/avatar/face-think.webp",
  excited: "/avatar/face-excited.webp",
  cool: "/avatar/face-cool.webp",
  determined: "/avatar/face-determined.webp",
  sleepy: "/avatar/face-sleepy.webp",
  angry: "/avatar/face-angry.webp",
};

/** Tanlash panelida ko'rinadiganlar: avatar emotsiyalari + oltin stiker. */
export const PICKER_KINDS = [...(Object.keys(FACE_STICKERS) as WallKind[]), "gold"] as WallKind[];
export const WALL_KIND_IDS = Object.keys(WALL_KINDS) as WallKind[];

export const NOTE_MAX = 40;
export const NAME_MAX = 24;

/** Boshqaruv belgilari va ortiqcha bo'shliqlar olib tashlanadi. */
const clean = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u001f\u007f​-‏‪-‮]/g, "").replace(/\s+/g, " ").trim())
    .pipe(z.string().max(max));

export const stickerSchema = z.object({
  kind: z.enum(WALL_KIND_IDS as [WallKind, ...WallKind[]]),
  note: clean(NOTE_MAX).optional().default(""),
  name: clean(NAME_MAX).optional().default(""),
  x: z.number().int().min(0).max(1000),
  y: z.number().int().min(0).max(1000),
  rot: z.number().int().min(-20).max(20).optional().default(0),
  /** honeypot — odam ko'rmaydi, bot to'ldiradi */
  website: z.string().max(200).optional().default(""),
});

export type StickerInput = z.infer<typeof stickerSchema>;

export type WallSticker = {
  id: number;
  kind: WallKind;
  note: string;
  name: string;
  x: number;
  y: number;
  rot: number;
  approved: boolean;
  createdAt: string;
};
