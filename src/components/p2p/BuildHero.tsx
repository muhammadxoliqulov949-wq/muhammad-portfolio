"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { Copy } from "./copy";
import type { Locale } from "@/lib/i18n-core";
import { Collectible } from "./Play";
import Shader from "./Shader";
import { SKINS, applySkin, currentSkin, matchSkin, type Skin } from "./skins";
import * as sfx from "./sfx";

/**
 * BuildHero — "Prompt → Product" imzo lahzasi.
 *
 * Prompt yoziladi, so'ng hero o'zini 4 bosqichda "quradi":
 *   0 wire  → faqat wireframe (punktir ramkalar, teglar)
 *   1 type  → matn joyiga tushadi
 *   2 style → rang, portret, tugmalar
 *   3 live  → tayyor, "deploy qilindi"
 *
 * Tayyor bo'lgach prompt satri tahrirlanadigan bo'ladi: mehmon "paper",
 * "terminal"… deb yozsa, sayt shu uslubda ko'z oldida qayta quriladi (skins.ts).
 *
 * Vizual o'tishlar to'liq CSS'da (`data-stage`); bu komponent faqat vaqtni
 * boshqaradi. Qayta tashrifda (sessionStorage) yoki reduced-motion'da
 * inline skript bo'yashdan oldin darhol 3-bosqichni qo'yadi — miltillash yo'q.
 */
const SEEN = "p2p-built";
const BOOT = `(function(){try{var s=document.currentScript.parentElement;if(sessionStorage.getItem('${SEEN}')||matchMedia('(prefers-reduced-motion: reduce)').matches){s.setAttribute('data-stage','3');s.setAttribute('data-typed','1');}}catch(e){}})();`;

type Props = {
  copy: Copy;
  locale: Locale;
  firstName: string;
  lastName: string;
  location: string;
  study?: string;
  portrait: string | null;
  portraitAlt: string;
  initials: string;
};

export default function BuildHero({ copy, locale, firstName, lastName, location, study, portrait, portraitAlt, initials }: Props) {
  const ref = useRef<HTMLElement>(null);
  const timers = useRef<number[]>([]);
  const [stage, setStage] = useState(0);
  const [typed, setTyped] = useState(0);
  const [draft, setDraft] = useState("");
  const [said, setSaid] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [skin, setSkin] = useState<Skin>("ember");
  const [sound, setSoundState] = useState(false);
  const full = copy.prompt.length;
  const typingDone = typed >= full;

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));

  const finish = useCallback(() => {
    clear();
    setTyped(full);
    setStage(3);
    sfx.chime();
    try {
      sessionStorage.setItem(SEEN, "1");
    } catch {
      /* private rejim — muhim emas */
    }
  }, [full]);

  const run = useCallback(() => {
    clear();
    setSaid(null);
    setStage(0);
    setTyped(0);
    const start = 450;
    const perChar = 26;
    for (let i = 1; i <= full; i++) at(start + i * perChar, () => setTyped(i));
    const t = start + full * perChar;
    at(t + 300, () => setStage(1));
    at(t + 1050, () => setStage(2));
    at(t + 2000, finish);
  }, [full, finish]);

  useEffect(() => {
    if (ref.current?.dataset.typed === "1") finish();
    else run();
    return clear;
  }, [run, finish]);

  // Har bir harf — klaviatura chiqillashi (ovoz yoqilgan bo'lsa).
  useEffect(() => {
    if (typed > 0 && typed < full) sfx.tick();
  }, [typed, full]);

  // Skin / ovoz holati boshqa joydan (terminal) ham o'zgarishi mumkin.
  useEffect(() => {
    const sync = () => {
      setSkin(currentSkin());
      setSoundState(sfx.soundOn());
    };
    sync();
    window.addEventListener("p2p:skin", sync);
    window.addEventListener("p2p:sound", sync);
    return () => {
      window.removeEventListener("p2p:skin", sync);
      window.removeEventListener("p2p:sound", sync);
    };
  }, []);

  /** Sayt yangi uslubda ko'z oldida qayta quriladi: wire → type → style → live. */
  const rebuild = useCallback((next: Skin, text?: string) => {
    clear();
    setNote(null);
    setSaid(text?.trim() || `skin: ${next}`);
    setStage(0);
    at(380, () => {
      applySkin(next);
      setStage(1);
    });
    at(820, () => setStage(2));
    at(1450, () => {
      setStage(3);
      sfx.chime();
    });
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = matchSkin(draft);
    if (!next) {
      setNote(copy.remixUnknown);
      return;
    }
    setDraft("");
    rebuild(next, draft);
  };

  const live = stage === 3;

  return (
    <section id="home" ref={ref} className="bh" data-stage={stage} suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: BOOT }} />
      <div className="bh__grid" aria-hidden />
      <Shader intensity={[0, 0.12, 0.65, 1][stage]} />

      <div className="u-container bh__inner">
        <div className="bh__prompt">
          <span className="bh__dots" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <span className="bh__file">{copy.promptFile}</span>
          {live ? (
            <form className="bh__input bh__remix" onSubmit={submit}>
              <span className="bh__chev" aria-hidden>
                ›
              </span>
              <label className="sr-only" htmlFor="bh-remix">
                {copy.remixPlaceholder}
              </label>
              <input
                id="bh-remix"
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setNote(null);
                  sfx.tick();
                }}
                placeholder={copy.remixPlaceholder}
                autoComplete="off"
                spellCheck={false}
              />
              <button type="submit" className="bh__send" aria-label="Enter" disabled={!draft.trim()}>
                ↵
              </button>
            </form>
          ) : (
            <p className="bh__input">
              <span className="bh__chev" aria-hidden>
                ›
              </span>
              <span className="sr-only">{said ?? copy.prompt}</span>
              {said ? (
                <span aria-hidden>
                  <span>{said}</span>
                  <i className="bh__caret" data-done />
                </span>
              ) : (
                <span aria-hidden>
                  <span>{copy.prompt.slice(0, typed)}</span>
                  <i className="bh__caret" data-done={typingDone || undefined} />
                  <span className="bh__ghost">{copy.prompt.slice(typed)}</span>
                </span>
              )}
            </p>
          )}
          <span className="bh__status" data-live={live || undefined}>
            <i aria-hidden />
            {copy.status[stage]}
          </span>
        </div>

        <div className="bh__chips" data-show={live || undefined} aria-live="polite">
          {note ? (
            <span className="bh__note">{note}</span>
          ) : (
            <>
              <span className="bh__try">{copy.remixTry}</span>
              {SKINS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="bh__chip"
                  aria-pressed={skin === s}
                  onClick={() => skin !== s && rebuild(s)}
                  tabIndex={live ? 0 : -1}
                >
                  {s}
                </button>
              ))}
            </>
          )}
        </div>

        <div className="bh__stage">
          <div className="bh__text">
            <p className="bh__eyebrow bld" data-tag="span">
              {copy.eyebrow}
            </p>
            <h1 className="bh__name bld" data-tag="h1">
              <span className="bh__first">{firstName}</span>
              {lastName ? <span className="bh__last">{lastName}</span> : null}
            </h1>
            <div className="bh__row">
              <p className="bh__lead bld" data-tag="p">
                {copy.lead}
              </p>
              <div className="bh__ctas bld" data-tag="nav">
                <a href="#work" className="btn-p2p btn-p2p--solid" data-magnetic>
                  {copy.ctaWork}
                  <span aria-hidden>↓</span>
                </a>
                <a href="#contact" className="btn-p2p" data-magnetic>
                  {copy.ctaTalk}
                  <span aria-hidden>↗</span>
                </a>
              </div>
            </div>
          </div>

          <figure className="bh__photo bld" data-tag="img">
            <div className="bh__photo-frame">
              {portrait ? (
                <Image
                  src={portrait}
                  alt={portraitAlt}
                  fill
                  priority
                  sizes="(min-width: 64rem) 26vw, 60vw"
                  className="bh__img"
                  unoptimized={portrait.startsWith("/api/media/")}
                />
              ) : (
                <span className="bh__mono">{initials}</span>
              )}
            </div>
            <Collectible id="hero" locale={locale} className="stk--hero" />
            <figcaption>
              <span>{location}</span>
              {study ? <span>{study}</span> : null}
            </figcaption>
          </figure>
        </div>

        <div className="bh__foot">
          <ol className="bh__log" aria-hidden>
            {copy.log.map((line, i) => (
              <li key={line} data-on={live || (typingDone && stage >= i) || undefined}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {line}
              </li>
            ))}
          </ol>
          <div className="bh__ctls">
            <button
              type="button"
              className="bh__ctl"
              aria-pressed={sound}
              onClick={() => sfx.setSound(!sound)}
            >
              {sound ? "♪" : "♪̸"} {copy.sound[sound ? 1 : 0]}
            </button>
            <button
              type="button"
              className="bh__ctl"
              onClick={() => window.dispatchEvent(new Event("p2p:terminal"))}
            >
              <kbd>/</kbd> {copy.terminal}
            </button>
            <button type="button" className="bh__ctl" onClick={live ? run : finish}>
              {live ? `↻ ${copy.replay}` : `${copy.skip} →`}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
