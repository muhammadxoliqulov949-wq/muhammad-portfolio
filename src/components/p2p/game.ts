/**
 * "O'ynaydigan sayt" holati — bug ovi va yashirin stikerlar.
 *
 * Hammasi brauzerning localStorage'ida: server bilmaydi, ro'yxatdan o'tish
 * shart emas. O'zgarishlar `p2p:play` hodisasi bilan tarqaladi, shunda HUD,
 * terminal va sirli sahifa bir-biridan bexabar holda sinxron turadi.
 */

export const BUG_GOAL = 10;

/** Yashirin stikerlar: id → qayerda turadi (faqat o'yinchiga ko'rsatiladigan maslahat). */
export const STICKERS = {
  hero: { glyph: "⚡", hint: { uz: "Bosh sahifaning yuqorisida", en: "Near the top of the home page", ru: "Вверху главной" } },
  terminal: { glyph: "⌘", hint: { uz: "Terminalda: ls", en: "In the terminal: ls", ru: "В терминале: ls" } },
  colophon: { glyph: "✎", hint: { uz: "Sayt qanday qurilgani haqidagi sahifada", en: "On the colophon page", ru: "На странице о сборке сайта" } },
  footer: { glyph: "☂", hint: { uz: "Eng pastda", en: "At the very bottom", ru: "В самом низу" } },
  debugger: { glyph: "🐞", hint: { uz: `${BUG_GOAL} ta bug tuting`, en: `Catch ${BUG_GOAL} bugs`, ru: `Поймайте ${BUG_GOAL} багов` } },
} as const;

export type StickerId = keyof typeof STICKERS;
export const STICKER_IDS = Object.keys(STICKERS) as StickerId[];

export type PlayState = { bugs: number; found: StickerId[]; off: boolean; foundAt?: number };

const KEY = "p2p-play";
const EMPTY: PlayState = { bugs: 0, found: [], off: false };

export function readPlay(): PlayState {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<PlayState> | null;
    if (!raw) return EMPTY;
    return {
      bugs: Number.isFinite(raw.bugs) ? Math.max(0, Math.floor(raw.bugs as number)) : 0,
      found: Array.isArray(raw.found) ? raw.found.filter((x): x is StickerId => x in STICKERS) : [],
      off: raw.off === true,
      foundAt: typeof raw.foundAt === "number" ? raw.foundAt : undefined,
    };
  } catch {
    return EMPTY;
  }
}

function write(next: PlayState, detail: PlayEvent) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode — o'yin shu sahifa davomida ishlayveradi */
  }
  window.dispatchEvent(new CustomEvent<PlayEvent>("p2p:play", { detail }));
}

export type PlayEvent =
  | { type: "bug"; total: number }
  | { type: "found"; id: StickerId; total: number; complete: boolean }
  | { type: "toggle"; off: boolean }
  | { type: "reset" };

/** Stiker topildi. Avval topilgan bo'lsa — false. */
export function collect(id: StickerId): boolean {
  const s = readPlay();
  if (s.found.includes(id)) return false;
  const found = [...s.found, id];
  const complete = found.length === STICKER_IDS.length;
  write({ ...s, found, foundAt: complete ? Date.now() : s.foundAt }, { type: "found", id, total: found.length, complete });
  return true;
}

export function squash(): number {
  const s = readPlay();
  const bugs = s.bugs + 1;
  write({ ...s, bugs }, { type: "bug", total: bugs });
  if (bugs >= BUG_GOAL) collect("debugger");
  return bugs;
}

export function setPlayOff(off: boolean) {
  write({ ...readPlay(), off }, { type: "toggle", off });
}

export function resetPlay() {
  write(EMPTY, { type: "reset" });
}

export const isComplete = (s: PlayState) => s.found.length === STICKER_IDS.length;
