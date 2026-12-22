"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n-core";
import * as sfx from "./sfx";
import { isComplete, readPlay, type PlayEvent } from "./game";
import {
  FACE_STICKERS,
  NAME_MAX,
  NOTE_MAX,
  PICKER_KINDS,
  WALL_KINDS,
  type WallKind,
  type WallSticker,
} from "./wall-rules";

/** Stiker yuzi: avatar emotsiyasi (die-cut rasm) yoki eski emoji. */
function Glyph({ kind }: { kind: WallKind }) {
  const img = FACE_STICKERS[kind];
  if (!img) return <>{WALL_KINDS[kind]}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={img} alt="" className="stk-face" draggable={false} loading="lazy" />;
}

/**
 * Stikerlar devori — mehmon stiker tanlaydi, devorga bosib yopishtiradi va
 * qisqa izoh qoldiradi. Yangi stiker admin tasdiqlaguncha faqat egasiga
 * ("tekshiruvda" belgisi bilan) ko'rinadi — u localStorage'da eslab qolinadi.
 */

const T = {
  uz: {
    pick: "Stiker tanlang",
    place: "Endi devorning istalgan joyiga bosing",
    note: "Qisqa izoh (ixtiyoriy)",
    name: "Ismingiz (ixtiyoriy)",
    stick: "Yopishtirish",
    cancel: "Bekor qilish",
    pending: "tekshiruvda",
    sent: "Rahmat! Stiker tasdiqlangach hammaga koʻrinadi.",
    soon: "Devor tez orada ochiladi — hozircha stiker saqlanmadi.",
    tooMany: "Biroz kuting — 10 daqiqada 3 ta stiker.",
    fail: "Saqlab boʻlmadi, qayta urinib koʻring.",
    empty: "Hali hech kim yoʻq — birinchi boʻling!",
    closed: "Devor tez orada ochiladi.",
    gold: "Oltin stiker — barcha yashirin stikerlarni topganlar uchun",
    board: "Stikerlar devori",
    anon: "mehmon",
  },
  en: {
    pick: "Pick a sticker",
    place: "Now click anywhere on the wall",
    note: "Short note (optional)",
    name: "Your name (optional)",
    stick: "Stick it",
    cancel: "Cancel",
    pending: "in review",
    sent: "Thanks! It will appear for everyone once approved.",
    soon: "The wall opens soon — this sticker wasn't saved yet.",
    tooMany: "Slow down a little — 3 stickers per 10 minutes.",
    fail: "Couldn't save it, please try again.",
    empty: "Nobody here yet — be the first!",
    closed: "The wall opens soon.",
    gold: "Gold sticker — for those who found every hidden sticker",
    board: "Sticker wall",
    anon: "guest",
  },
  ru: {
    pick: "Выберите стикер",
    place: "Теперь нажмите в любом месте стены",
    note: "Короткая заметка (необязательно)",
    name: "Ваше имя (необязательно)",
    stick: "Приклеить",
    cancel: "Отмена",
    pending: "на проверке",
    sent: "Спасибо! Стикер появится для всех после проверки.",
    soon: "Стена скоро откроется — стикер пока не сохранён.",
    tooMany: "Подождите немного — 3 стикера за 10 минут.",
    fail: "Не удалось сохранить, попробуйте ещё раз.",
    empty: "Здесь пока никого — будьте первым!",
    closed: "Стена скоро откроется.",
    gold: "Золотой стикер — для тех, кто нашёл все скрытые стикеры",
    board: "Стена стикеров",
    anon: "гость",
  },
} satisfies Record<Locale, unknown>;

const MINE = "p2p-wall-mine";

function readMine(): WallSticker[] {
  try {
    const list = JSON.parse(localStorage.getItem(MINE) ?? "[]") as WallSticker[];
    return Array.isArray(list) ? list.filter((s) => s && s.kind in WALL_KINDS).slice(-6) : [];
  } catch {
    return [];
  }
}

type Draft = { x: number; y: number; rot: number };

export default function Wall({ initial, ready, locale }: { initial: WallSticker[]; ready: boolean; locale: Locale }) {
  const copy = T[locale] ?? T.uz;
  const [mine, setMine] = useState<WallSticker[]>([]);
  const [kind, setKind] = useState<WallKind | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [note, setNote] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [gold, setGold] = useState(false);
  const [fresh, setFresh] = useState<number | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLInputElement>(null);
  const honey = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMine(readMine().filter((m) => !initial.some((s) => s.id === m.id)));
    setGold(isComplete(readPlay()));
    const on = (e: Event) => {
      const d = (e as CustomEvent<PlayEvent>).detail;
      if (d.type === "found" || d.type === "reset") setGold(isComplete(readPlay()));
    };
    window.addEventListener("p2p:play", on);
    return () => window.removeEventListener("p2p:play", on);
  }, [initial]);

  useEffect(() => {
    if (draft) noteRef.current?.focus();
  }, [draft]);

  const placeAt = (clientX: number, clientY: number) => {
    const r = board.current?.getBoundingClientRect();
    if (!r || !kind) return;
    const x = Math.round(Math.min(960, Math.max(40, ((clientX - r.left) / r.width) * 1000)));
    const y = Math.round(Math.min(930, Math.max(70, ((clientY - r.top) / r.height) * 1000)));
    setDraft({ x, y, rot: Math.round(Math.random() * 24 - 12) });
    setMsg(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kind || !draft || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/stickers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, note, name, ...draft, website: honey.current?.value ?? "" }),
      });
      if (res.status === 503) return setMsg(copy.soon);
      if (res.status === 429) return setMsg(copy.tooMany);
      if (!res.ok) return setMsg(copy.fail);
      const data = (await res.json()) as { sticker?: WallSticker };
      const s: WallSticker = data.sticker ?? {
        id: Date.now(),
        kind,
        note,
        name,
        ...draft,
        approved: false,
        createdAt: new Date().toISOString(),
      };
      const next = [...readMine(), s].slice(-6);
      try {
        localStorage.setItem(MINE, JSON.stringify(next));
      } catch {
        /* private rejim */
      }
      setMine((m) => [...m, s]);
      setFresh(s.id);
      sfx.chime();
      setMsg(copy.sent);
      setDraft(null);
      setKind(null);
      setNote("");
    } catch {
      setMsg(copy.fail);
    } finally {
      setBusy(false);
    }
  };

  const all = [...initial, ...mine];

  return (
    <div className="wall">
      <div className="wall__tray" role="radiogroup" aria-label={copy.pick}>
        {PICKER_KINDS.map((k) => {
          const locked = k === "gold" && !gold;
          if (k === "gold" && !gold) {
            return (
              <span key={k} className="wall__pick" data-locked title={copy.gold} aria-hidden>
                🔒
              </span>
            );
          }
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              className="wall__pick"
              data-gold={k === "gold" || undefined}
              disabled={locked}
              title={k === "gold" ? copy.gold : undefined}
              onClick={() => {
                setKind(kind === k ? null : k);
                setDraft(null);
                sfx.hover();
              }}
            >
              <span aria-hidden className={FACE_STICKERS[k] ? "wall__pick-face" : undefined}>
                <Glyph kind={k} />
              </span>
              <span className="sr-only">{k}</span>
            </button>
          );
        })}
        <p className="wall__hint" aria-live="polite">
          {msg ?? (kind ? copy.place : copy.pick)}
        </p>
      </div>

      <div
        ref={board}
        className="wall__board"
        data-armed={(kind && !draft) || undefined}
        role="group"
        aria-label={copy.board}
        tabIndex={kind && !draft ? 0 : -1}
        onClick={(e) => {
          if (!kind || draft) return;
          if ((e.target as HTMLElement).closest(".wall__form")) return;
          placeAt(e.clientX, e.clientY);
        }}
        onKeyDown={(e) => {
          if (kind && !draft && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            const r = board.current!.getBoundingClientRect();
            placeAt(r.left + r.width * (0.2 + Math.random() * 0.6), r.top + r.height * (0.2 + Math.random() * 0.6));
          }
        }}
      >
        {all.length === 0 && !draft ? <p className="wall__empty">{ready ? copy.empty : copy.closed}</p> : null}

        {all.map((s) => (
          <figure
            key={s.id}
            className="wall__stk"
            data-pending={!s.approved || undefined}
            data-fresh={fresh === s.id || undefined}
            style={{ left: `${s.x / 10}%`, top: `${s.y / 10}%`, ["--r" as string]: `${s.rot}deg` }}
            tabIndex={0}
          >
            <span
              className="wall__glyph"
              data-face={FACE_STICKERS[s.kind] ? "1" : undefined}
              style={FACE_STICKERS[s.kind] ? { ["--m" as string]: `url(${FACE_STICKERS[s.kind]})` } : undefined}
              aria-hidden
            >
              <Glyph kind={s.kind} />
            </span>
            <figcaption>
              {s.note ? <span className="wall__note">“{s.note}”</span> : null}
              <span className="wall__who">
                — {s.name || copy.anon}
                {!s.approved ? ` · ${copy.pending}` : ""}
              </span>
            </figcaption>
          </figure>
        ))}

        {draft && kind ? (
          <>
            <span
              className="wall__stk wall__stk--ghost"
              style={{ left: `${draft.x / 10}%`, top: `${draft.y / 10}%`, ["--r" as string]: `${draft.rot}deg` }}
              aria-hidden
            >
              <span
                className="wall__glyph"
                data-face={FACE_STICKERS[kind] ? "1" : undefined}
                style={FACE_STICKERS[kind] ? { ["--m" as string]: `url(${FACE_STICKERS[kind]})` } : undefined}
              >
                <Glyph kind={kind} />
              </span>
            </span>
            <form
              className="wall__form"
              data-flip={draft.x > 600 || undefined}
              data-up={draft.y > 560 || undefined}
              style={{ left: `${draft.x / 10}%`, top: `${draft.y / 10}%` }}
              onSubmit={submit}
            >
              <label className="sr-only" htmlFor="wall-note">
                {copy.note}
              </label>
              <input
                ref={noteRef}
                id="wall-note"
                value={note}
                maxLength={NOTE_MAX}
                placeholder={copy.note}
                onChange={(e) => setNote(e.target.value)}
                autoComplete="off"
              />
              <label className="sr-only" htmlFor="wall-name">
                {copy.name}
              </label>
              <input
                id="wall-name"
                value={name}
                maxLength={NAME_MAX}
                placeholder={copy.name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="nickname"
              />
              <input ref={honey} className="wall__hp" tabIndex={-1} autoComplete="off" aria-hidden name="website" />
              <div className="wall__form-row">
                <button type="button" onClick={() => setDraft(null)}>
                  {copy.cancel}
                </button>
                <button type="submit" disabled={busy} data-primary>
                  {copy.stick}
                </button>
              </div>
            </form>
          </>
        ) : null}
      </div>
    </div>
  );
}
