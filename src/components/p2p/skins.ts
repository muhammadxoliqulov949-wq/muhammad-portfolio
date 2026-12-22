/**
 * Skinlar — "prompt bilan saytni qayta qurish" uchun 5 ta to'liq ishlangan uslub.
 *
 * Skin `<html data-skin="…">` orqali qo'llanadi; ranglar/shriftlar p2p.css'da.
 * Mehmon prompt yozadi → `matchSkin` kalit so'zlardan uslubni topadi.
 * Tanlov sessiya davomida saqlanadi (sessionStorage) — keyingi tashrifda sayt
 * yana asl holida ochiladi.
 */
export type Skin = "ember" | "paper" | "terminal" | "brutal" | "noir";

export const SKINS: Skin[] = ["ember", "paper", "terminal", "brutal", "noir"];

const KEYWORDS: Record<Skin, string[]> = {
  ember: ["ember", "default", "original", "reset", "orange", "asl", "apelsin", "qaytar", "оригинал", "сброс", "оранж"],
  paper: ["paper", "editorial", "newspaper", "magazine", "light", "serif", "qog'oz", "qogoz", "gazeta", "jurnal", "yorug", "kun", "бумаг", "газет", "журнал", "светл"],
  terminal: ["terminal", "hacker", "matrix", "code", "retro", "console", "kod", "xaker", "терминал", "хакер", "матриц", "код"],
  brutal: ["brutal", "brutalist", "bold", "raw", "loud", "qo'pol", "qopol", "dag'al", "брутал", "грубо", "смел"],
  noir: ["noir", "dark", "black", "minimal", "mono", "tun", "qora", "qorong", "нуар", "тёмн", "темн", "черн", "минимал"],
};

export const SKIN_KEY = "p2p-skin";

export function matchSkin(input: string): Skin | null {
  const q = input.toLowerCase().replace(/[ʻʼ`’]/g, "'");
  for (const skin of SKINS) if (q.split(/\s+/).includes(skin)) return skin;
  for (const skin of SKINS) if (KEYWORDS[skin].some((k) => q.includes(k))) return skin;
  return null;
}

export function currentSkin(): Skin {
  const s = document.documentElement.dataset.skin as Skin | undefined;
  return s && SKINS.includes(s) ? s : "ember";
}

/** Skinni qo'llaydi: ranglar 0.6s davomida silliq almashadi. */
export function applySkin(skin: Skin) {
  const root = document.documentElement;
  root.classList.add("skin-anim");
  if (skin === "ember") delete root.dataset.skin;
  else root.dataset.skin = skin;
  try {
    if (skin === "ember") sessionStorage.removeItem(SKIN_KEY);
    else sessionStorage.setItem(SKIN_KEY, skin);
  } catch {
    /* private rejim */
  }
  window.dispatchEvent(new CustomEvent("p2p:skin", { detail: skin }));
  window.setTimeout(() => root.classList.remove("skin-anim"), 700);
}

/** Bo'yashdan oldin ishlaydigan skript — skin miltillamasdan tiklanadi. */
export const SKIN_BOOT = `(function(){try{var s=sessionStorage.getItem('${SKIN_KEY}');if(s&&/^(paper|terminal|brutal|noir)$/.test(s))document.documentElement.setAttribute('data-skin',s);}catch(e){}})();`;
