"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n-core";
import * as sfx from "./sfx";
import {
  BUG_GOAL,
  STICKERS,
  STICKER_IDS,
  collect,
  isComplete,
  readPlay,
  setPlayOff,
  squash,
  type PlayEvent,
  type PlayState,
  type StickerId,
} from "./game";

/**
 * "O'ynaydigan sayt": bug ovi + yashirin stikerlar kolleksiyasi.
 *
 *  - Vaqti-vaqti bilan ekranda kichkina bug paydo bo'lib yuradi; bosilsa eziladi.
 *  - Sayt bo'ylab 5 ta stiker yashirilgan (`<Collectible id=…/>`).
 *  - Pastki o'ng burchakdagi HUD faqat o'yin boshlangandan keyin ko'rinadi —
 *    o'ynamaydigan mehmonni hech narsa bezovta qilmaydi.
 *
 * Reduced motion'da bug chiqmaydi (stikerlar baribir topiladi).
 */

const T = {
  uz: {
    bug: "Bug — ushlash uchun bosing",
    caught: (n: number) => `${n} ta bug tuzatildi`,
    badge: "Debugger nishoni! Siz ham kodni tuzatar ekansiz 🐞",
    found: (n: number) => `Stiker topildi · ${n}/${STICKER_IDS.length}`,
    complete: "Hammasi topildi! Sirli sahifa ochildi →",
    title: "Kolleksiya",
    bugs: "Tutilgan buglar",
    open: "Sirli sahifa",
    off: "Oʻyinni oʻchirish",
    on: "Oʻyinni yoqish",
    hud: "Oʻyin kolleksiyasi",
    sticker: "Yashirin stiker — olish uchun bosing",
  },
  en: {
    bug: "Bug — click to catch",
    caught: (n: number) => `${n} bugs fixed`,
    badge: "Debugger badge! You fix things too 🐞",
    found: (n: number) => `Sticker found · ${n}/${STICKER_IDS.length}`,
    complete: "All found! The secret page is open →",
    title: "Collection",
    bugs: "Bugs caught",
    open: "Secret page",
    off: "Turn the game off",
    on: "Turn the game on",
    hud: "Game collection",
    sticker: "Hidden sticker — click to collect",
  },
  ru: {
    bug: "Баг — нажмите, чтобы поймать",
    caught: (n: number) => `Исправлено багов: ${n}`,
    badge: "Значок дебаггера! Вы тоже чините код 🐞",
    found: (n: number) => `Стикер найден · ${n}/${STICKER_IDS.length}`,
    complete: "Все найдены! Секретная страница открыта →",
    title: "Коллекция",
    bugs: "Поймано багов",
    open: "Секретная страница",
    off: "Выключить игру",
    on: "Включить игру",
    hud: "Игровая коллекция",
    sticker: "Скрытый стикер — нажмите, чтобы забрать",
  },
} satisfies Record<Locale, unknown>;

export const playText = (locale: Locale) => T[locale] ?? T.uz;

/* ------------------------------------------------------------------ *
 * Yashirin stiker
 * ------------------------------------------------------------------ */

export function Collectible({ id, locale, className = "" }: { id: StickerId; locale: Locale; className?: string }) {
  const [gone, setGone] = useState(true);
  const [flying, setFlying] = useState(false);

  useEffect(() => {
    // localStorage faqat klientda — birinchi chizishdan keyin o'qiladi
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGone(readPlay().found.includes(id));
    const on = (e: Event) => {
      const d = (e as CustomEvent<PlayEvent>).detail;
      if (d.type === "reset") setGone(false);
    };
    window.addEventListener("p2p:play", on);
    return () => window.removeEventListener("p2p:play", on);
  }, [id]);

  if (gone && !flying) return null;

  return (
    <button
      type="button"
      className={`stk ${className}`}
      data-flying={flying || undefined}
      aria-label={playText(locale).sticker}
      onClick={() => {
        if (flying) return;
        setFlying(true);
        sfx.collectSound();
        collect(id);
        window.setTimeout(() => {
          setFlying(false);
          setGone(true);
        }, 700);
      }}
    >
      <span aria-hidden>{STICKERS[id].glyph}</span>
    </button>
  );
}

/* ------------------------------------------------------------------ *
 * Bug ovi + HUD
 * ------------------------------------------------------------------ */

type Bug = { id: number; x: number; y: number; a: number };
type Splat = { id: number; x: number; y: number };

export default function Play({ locale }: { locale: Locale }) {
  const copy = playText(locale);
  const [state, setState] = useState<PlayState>({ bugs: 0, found: [], off: false });
  const [bug, setBug] = useState<Bug | null>(null);
  const [splats, setSplats] = useState<Splat[]>([]);
  const [toast, setToast] = useState<{ id: number; text: string; href?: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [bump, setBump] = useState(0);
  const [summon, setSummon] = useState(false);
  const bugEl = useRef<HTMLButtonElement>(null);
  const motion = useRef<{ x: number; y: number; a: number; v: number; born: number } | null>(null);

  const say = useCallback((text: string, href?: string) => {
    setToast({ id: Date.now(), text, href });
  }, []);

  // Holat: localStorage + boshqa komponentlardagi o'zgarishlar
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(readPlay());
    const on = (e: Event) => {
      const d = (e as CustomEvent<PlayEvent>).detail;
      setState(readPlay());
      setBump((b) => b + 1);
      if (d.type === "found") {
        if (d.complete) say(copy.complete, "/topildi");
        else if (d.id === "debugger") say(copy.badge);
        else say(copy.found(d.total));
      }
    };
    window.addEventListener("p2p:play", on);
    return () => window.removeEventListener("p2p:play", on);
  }, [copy, say]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), toast.href ? 6000 : 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Avatar "bug chiqar" desa — darhol (o'yin o'chirilgan bo'lsa ham yoqiladi)
  useEffect(() => {
    const onNow = () => {
      if (readPlay().off) setPlayOff(false);
      setSummon(true);
      setBump((b) => b + 1);
    };
    window.addEventListener("p2p:bug-now", onNow);
    return () => window.removeEventListener("p2p:bug-now", onNow);
  }, []);

  // Bug tug'ilishi
  useEffect(() => {
    if (state.off || bug) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches && !summon) return;
    const delay = summon ? 350 : state.bugs === 0 ? 9000 : 18000 + Math.random() * 16000;
    const t = window.setTimeout(() => {
      const busy =
        !summon &&
        (document.hidden ||
        document.querySelector(".term[data-open]") ||
          document.activeElement?.matches("input, textarea, select, [contenteditable]"));
      if (busy) {
        setBump((b) => b + 1); // qayta rejalashtirish
        return;
      }
      // Ekran chetidan kiradi
      const w = window.innerWidth;
      const h = window.innerHeight;
      const side = Math.floor(Math.random() * 4);
      const x = side === 0 ? -30 : side === 1 ? w + 30 : Math.random() * w;
      const y = side === 2 ? -30 : side === 3 ? h + 30 : 120 + Math.random() * (h - 240);
      const a = Math.atan2(h / 2 - y, w / 2 - x) + (Math.random() - 0.5);
      motion.current = { x, y, a, v: 1.4 + Math.random() * 0.8, born: performance.now() };
      setBug({ id: Date.now(), x, y, a });
      setSummon(false);
    }, delay);
    return () => window.clearTimeout(t);
  }, [state.off, state.bugs, bug, bump, summon]);

  // Bug harakati — React render'isiz, to'g'ridan-to'g'ri transform
  useEffect(() => {
    if (!bug) return;
    let raf = 0;
    let pause = 0;
    const step = (now: number) => {
      const m = motion.current;
      const el = bugEl.current;
      if (!m || !el) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const age = now - m.born;
      if (now < pause) {
        raf = requestAnimationFrame(step);
        return;
      }
      // Tasodifiy burilish; ba'zan to'xtab "hidlaydi"
      m.a += (Math.random() - 0.5) * 0.35;
      if (Math.random() < 0.006) pause = now + 300 + Math.random() * 600;
      if (age < 14000) {
        // Ekrandan chiqib ketmasin — markazga qaytariladi
        const pad = 40;
        if (m.x < pad || m.x > w - pad || m.y < 90 || m.y > h - pad) {
          const target = Math.atan2(h / 2 - m.y, w / 2 - m.x);
          m.a += Math.sin(target - m.a) * 0.25;
        }
      }
      m.x += Math.cos(m.a) * m.v;
      m.y += Math.sin(m.a) * m.v;
      el.style.transform = `translate3d(${m.x - 14}px, ${m.y - 14}px, 0) rotate(${m.a + Math.PI / 2}rad)`;
      const out = m.x < -60 || m.x > w + 60 || m.y < -60 || m.y > h + 60;
      if (age > 16000 && out) {
        setBug(null);
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [bug]);

  const catchBug = () => {
    const m = motion.current;
    if (!m) return;
    sfx.splat();
    const s = { id: Date.now(), x: m.x, y: m.y };
    setSplats((list) => [...list.slice(-3), s]);
    window.setTimeout(() => setSplats((list) => list.filter((x) => x.id !== s.id)), 1400);
    setBug(null);
    motion.current = null;
    const n = squash();
    if (n < BUG_GOAL) say(copy.caught(n));
  };

  const started = state.bugs > 0 || state.found.length > 0;
  const complete = isComplete(state);

  return (
    <>
      <div className="bugs" aria-live="off">
        {bug ? (
          <button
            ref={bugEl}
            key={bug.id}
            type="button"
            className="bug"
            aria-label={copy.bug}
            style={{ transform: `translate3d(${bug.x - 14}px, ${bug.y - 14}px, 0)` }}
            onClick={catchBug}
          >
            <BugSvg />
          </button>
        ) : null}
        {splats.map((s) => (
          <span key={s.id} className="splat" style={{ left: s.x, top: s.y }} aria-hidden>
            <i />✓
          </span>
        ))}
      </div>

      {toast ? (
        <div className="play-toast" key={toast.id} role="status">
          {toast.href ? <Link href={toast.href}>{toast.text}</Link> : toast.text}
        </div>
      ) : null}

      {started ? (
        <div className="play-hud" data-open={open || undefined}>
          {open ? (
            <div className="play-panel" id="play-panel">
              <p className="play-panel__title">{copy.title}</p>
              <ul className="play-panel__grid">
                {STICKER_IDS.map((id) => {
                  const have = state.found.includes(id);
                  return (
                    <li key={id} data-have={have || undefined}>
                      <span className="play-panel__glyph" aria-hidden>
                        {have ? STICKERS[id].glyph : "?"}
                      </span>
                      <span className="play-panel__hint">{STICKERS[id].hint[locale] ?? STICKERS[id].hint.uz}</span>
                    </li>
                  );
                })}
              </ul>
              <p className="play-panel__row">
                <span>{copy.bugs}</span>
                <b>
                  {state.bugs}
                  {state.bugs < BUG_GOAL ? ` / ${BUG_GOAL}` : " ✓"}
                </b>
              </p>
              <div className="play-panel__actions">
                {complete ? (
                  <Link href="/topildi" className="play-panel__link">
                    {copy.open} →
                  </Link>
                ) : null}
                <button type="button" onClick={() => setPlayOff(!state.off)}>
                  {state.off ? copy.on : copy.off}
                </button>
              </div>
            </div>
          ) : null}
          <button
            type="button"
            className="play-hud__btn"
            aria-expanded={open}
            aria-controls="play-panel"
            aria-label={copy.hud}
            onClick={() => setOpen((o) => !o)}
          >
            <span key={`b${bump}`} className="play-hud__pop">
              🐞 {state.bugs}
            </span>
            <span className="play-hud__sep" aria-hidden />
            <span>
              ★ {state.found.length}/{STICKER_IDS.length}
            </span>
          </button>
        </div>
      ) : null}
    </>
  );
}

function BugSvg() {
  return (
    <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden>
      <g className="bug__legs" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none">
        <path className="l1" d="M9 11 L4 8 M9 15 L3 15 M9 19 L4 22" />
        <path className="l2" d="M19 11 L24 8 M19 15 L25 15 M19 19 L24 22" />
        <path d="M12 6 L10 2 M16 6 L18 2" />
      </g>
      <ellipse cx="14" cy="16" rx="6" ry="8" fill="currentColor" />
      <circle cx="14" cy="7.5" r="3.4" fill="currentColor" />
      <path d="M14 9 V23.5" stroke="var(--c-canvas, #111)" strokeWidth="1.2" />
      <circle cx="11.5" cy="14" r="1.1" fill="var(--c-canvas, #111)" />
      <circle cx="16.5" cy="18" r="1.1" fill="var(--c-canvas, #111)" />
    </svg>
  );
}
