"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n-core";
import { BUG_GOAL, STICKERS, STICKER_IDS, isComplete, readPlay, resetPlay, type PlayState } from "./game";

/**
 * Sirli sahifa — barcha yashirin stikerlarni topganlarga "Kashfiyotchi"
 * sertifikati. Holat faqat brauzerda (localStorage) — server hech narsa
 * saqlamaydi, shuning uchun sahifa har mehmonga o'zinikini ko'rsatadi.
 */

const T = {
  uz: {
    lockedTitle: "Bu sahifa hali yopiq.",
    lockedLead: "Sayt bo'ylab 5 ta stiker yashirilgan. Hammasini topsangiz, bu eshik ochiladi.",
    progress: "Topilgan",
    eyebrow: "Kashfiyotchi sertifikati",
    title: "Siz hammasini topdingiz.",
    body: "Bu saytni men kabi ko'rdingiz — har burchagini titkilab, terminaliga yozib, buglarini tutib. Rahmat, shunday mehmonlar uchun qurganman.",
    date: "Sana",
    bugs: "Tuzatilgan buglar",
    no: "Raqam",
    gold: "Endi devorga 🏆 oltin stiker yopishtira olasiz",
    toWall: "Devorga o'tish →",
    sign: "— Muhammad",
    reset: "Kolleksiyani tozalash",
    home: "← Bosh sahifa",
  },
  en: {
    lockedTitle: "This page is still locked.",
    lockedLead: "Five stickers are hidden across the site. Find them all and this door opens.",
    progress: "Found",
    eyebrow: "Explorer certificate",
    title: "You found them all.",
    body: "You looked at this site the way I do — digging into every corner, typing into the terminal, catching its bugs. Thank you; I built it for visitors like you.",
    date: "Date",
    bugs: "Bugs fixed",
    no: "No.",
    gold: "You can now stick a 🏆 gold sticker on the wall",
    toWall: "Go to the wall →",
    sign: "— Muhammad",
    reset: "Reset collection",
    home: "← Home",
  },
  ru: {
    lockedTitle: "Эта страница пока закрыта.",
    lockedLead: "На сайте спрятаны 5 стикеров. Найдите их все — и дверь откроется.",
    progress: "Найдено",
    eyebrow: "Сертификат исследователя",
    title: "Вы нашли всё.",
    body: "Вы смотрели на этот сайт так же, как я — заглядывали в каждый угол, писали в терминал, ловили баги. Спасибо, я строил его для таких гостей.",
    date: "Дата",
    bugs: "Исправлено багов",
    no: "№",
    gold: "Теперь можно приклеить на стену 🏆 золотой стикер",
    toWall: "К стене →",
    sign: "— Мухаммад",
    reset: "Сбросить коллекцию",
    home: "← Главная",
  },
} satisfies Record<Locale, unknown>;

export default function Secret({ locale }: { locale: Locale }) {
  const c = T[locale] ?? T.uz;
  const [state, setState] = useState<PlayState | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(readPlay());
    const on = () => setState(readPlay());
    window.addEventListener("p2p:play", on);
    return () => window.removeEventListener("p2p:play", on);
  }, []);

  if (!state) return <div className="sec sec--wait" aria-busy />;

  if (!isComplete(state)) {
    return (
      <div className="sec">
        <p className="sec__lock" aria-hidden>
          🔒
        </p>
        <h1 className="sec__title">{c.lockedTitle}</h1>
        <p className="sec__lead">{c.lockedLead}</p>
        <ul className="sec__grid">
          {STICKER_IDS.map((id) => {
            const have = state.found.includes(id);
            return (
              <li key={id} data-have={have || undefined}>
                <span aria-hidden>{have ? STICKERS[id].glyph : "?"}</span>
                <small>{STICKERS[id].hint[locale] ?? STICKERS[id].hint.uz}</small>
              </li>
            );
          })}
        </ul>
        <p className="sec__progress">
          {c.progress}: <b>{state.found.length}</b> / {STICKER_IDS.length}
        </p>
        <Link href="/" className="btn-p2p">
          {c.home}
        </Link>
      </div>
    );
  }

  const when = state.foundAt ? new Date(state.foundAt) : null;
  const serial = String((state.foundAt ?? 0) % 100000).padStart(5, "0");

  return (
    <div className="sec sec--open">
      <div className="sec__confetti" aria-hidden>
        {Array.from({ length: 18 }, (_, i) => (
          <i key={i} style={{ ["--i" as string]: i }} />
        ))}
      </div>
      <article className="cert">
        <p className="cert__eyebrow">{c.eyebrow}</p>
        <h1 className="cert__title">{c.title}</h1>
        <p className="cert__stickers" aria-hidden>
          {STICKER_IDS.map((id) => (
            <span key={id}>{STICKERS[id].glyph}</span>
          ))}
        </p>
        <p className="cert__body">{c.body}</p>
        <dl className="cert__meta">
          <div>
            <dt>{c.date}</dt>
            <dd>{when ? when.toLocaleDateString(locale === "uz" ? "uz-UZ" : locale) : "—"}</dd>
          </div>
          <div>
            <dt>{c.bugs}</dt>
            <dd>
              {state.bugs}
              {state.bugs >= BUG_GOAL ? " ✓" : ""}
            </dd>
          </div>
          <div>
            <dt>{c.no}</dt>
            <dd>#{serial}</dd>
          </div>
        </dl>
        <p className="cert__sign">{c.sign}</p>
        <span className="cert__seal" aria-hidden>
          MX
        </span>
      </article>
      <p className="sec__gold">{c.gold}</p>
      <div className="sec__actions">
        <Link href="/#wall" className="btn-p2p btn-p2p--solid">
          {c.toWall}
        </Link>
        <button type="button" className="sec__reset" onClick={() => resetPlay()}>
          {c.reset}
        </button>
      </div>
    </div>
  );
}
