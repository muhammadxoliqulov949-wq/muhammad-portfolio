"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Loyihalar orbitasi: markazda asosiy loyiha (AI Motion Studio), qolganlari
 * uning atrofida ellips bo'ylab suzib aylanadi. Oldinga kelgan karta
 * kattalashadi, orqadagisi kichrayib xiralashadi. Sichqoncha ustiga kelsa
 * orbita to'xtaydi; sudrab aylantirish mumkin.
 *
 * Telefonda — boshqa tajriba: asosiy loyiha tepada, qolganlari barmoq bilan
 * suriladigan 3D "koloda" (scroll-snap). Markazdagi karta to'liq, yondagilari
 * burilib, kichrayib orqaga ketadi; pastda hisoblagich va nuqtalar.
 */
export default function ProjectOrbit({ core, items }: { core: ReactNode; items: ReactNode[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  // Telefon kolodasi: har bir kartaning markazdan uzoqligi → --p (-1…1)
  useEffect(() => {
    const deck = deckRef.current;
    if (!deck) return;
    const mq = window.matchMedia("(max-width: 39.99rem)");
    const cards = Array.from(deck.querySelectorAll<HTMLElement>(".orb__item"));
    let raf = 0;
    const paint = () => {
      raf = 0;
      if (!mq.matches) return;
      const mid = deck.scrollLeft + deck.clientWidth / 2;
      let best = 0;
      let bestD = Infinity;
      cards.forEach((c, i) => {
        const center = c.offsetLeft + c.offsetWidth / 2;
        const d = (center - mid) / c.offsetWidth;
        const p = Math.max(-1, Math.min(1, d));
        c.style.setProperty("--p", p.toFixed(3));
        c.style.setProperty("--ap", Math.abs(p).toFixed(3));
        if (Math.abs(d) < bestD) {
          bestD = Math.abs(d);
          best = i;
        }
      });
      setActive(best);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    paint();
    deck.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    mq.addEventListener("change", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      deck.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      mq.removeEventListener("change", onScroll);
    };
  }, []);

  const goTo = (i: number) => {
    const deck = deckRef.current;
    const card = deck?.querySelectorAll<HTMLElement>(".orb__item")[i];
    if (!deck || !card) return;
    deck.scrollTo({ left: card.offsetLeft - (deck.clientWidth - card.offsetWidth) / 2, behavior: "smooth" });
  };

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>(".orb__item"));
    const mq = window.matchMedia("(min-width: 64rem)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const n = els.length;
    let base = -Math.PI / 2;
    let vel = reduce ? 0 : 0.12; // rad/s
    let paused = false;
    let inView = true;
    let raf = 0;
    let last = performance.now();
    let drag: { x: number; base: number } | null = null;

    // O'lchamlar keshda: har kadrda layout o'qilmaydi (majburiy reflow yo'q)
    let w = 0, h = 0, cw = 260, ch = 300;
    const measure = () => {
      w = root.clientWidth;
      h = root.clientHeight;
      cw = els[0]?.offsetWidth ?? 260;
      ch = els[0]?.offsetHeight ?? 300;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);

    // Hover holati hodisalardan — har kadrda :hover tekshirilmaydi
    const hovered = new Set<HTMLElement>();
    const onEnter = (e: Event) => hovered.add(e.currentTarget as HTMLElement);
    const onLeave = (e: Event) => hovered.delete(e.currentTarget as HTMLElement);
    for (const el of els) {
      el.addEventListener("pointerenter", onEnter);
      el.addEventListener("pointerleave", onLeave);
      el.addEventListener("focusin", onEnter);
      el.addEventListener("focusout", onLeave);
    }

    // Oxirgi yozilgan qiymatlar: o'zgarmasa DOM'ga tegmaymiz (repaint kam)
    const prev = els.map(() => ({ z: "", o: "", f: "" }));
    const se = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.45);

    const place = (t: number) => {
      const rx = Math.max(160, w / 2 - cw / 2 - 8);
      const ry = Math.max(120, h / 2 - ch * 0.32);
      els.forEach((el, i) => {
        // Halqa markaz atrofida vertikal tekislikda aylanadi: yon tomonlarda
        // karta to'liq ko'rinadi, tepada/pastda kichrayib markaz ortiga o'tadi.
        // "Super-ellips": diagonalda ham karta markazdagi asosiy loyihani yopmaydi.
        const a = base + (i / n) * Math.PI * 2;
        const x = se(Math.cos(a)) * rx;
        const depth = Math.abs(Math.cos(a)); // 1 — yonda (oldinda), 0 — tepada/pastda (orqada)
        const bob = Math.sin(t / 900 + i * 1.7) * 8;
        const y = se(Math.sin(a)) * ry + bob;
        const s = 0.6 + depth * 0.42;
        const hover = hovered.has(el);
        el.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${(hover ? 1.1 : s).toFixed(3)}) rotateY(${(Math.cos(a) * -10).toFixed(2)}deg)`;
        const p = prev[i];
        const z = hover ? "200" : String(depth > 0.55 ? Math.round(60 + depth * 40) : Math.round(depth * 40));
        // Shaffoflik va blur pog'onali — har kadr emas, sezilarli o'zgarishda yoziladi
        const o = (Math.round((0.35 + depth * 0.65) * 20) / 20).toFixed(2);
        const f = depth < 0.4 && !hover ? `blur(${(Math.round((0.4 - depth) * 7 * 2) / 2).toFixed(1)}px)` : "none";
        if (p.z !== z) el.style.zIndex = p.z = z;
        if (p.o !== o) el.style.opacity = p.o = o;
        if (p.f !== f) el.style.filter = p.f = f;
      });
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!mq.matches || !inView) return;
      if (!paused && !drag) base += vel * dt;
      place(now);
    };

    const clear = () => {
      if (mq.matches) return;
      prev.forEach((p) => (p.z = p.o = p.f = ""));
      for (const el of els) {
        el.style.transform = "";
        el.style.zIndex = "";
        el.style.opacity = "";
        el.style.filter = "";
      }
    };
    mq.addEventListener("change", clear);

    const io = new IntersectionObserver(([e]) => {
      inView = Boolean(e?.isIntersecting);
    });
    io.observe(root);

    const enter = () => {
      paused = true;
    };
    const leave = () => {
      paused = false;
    };
    for (const el of els) {
      el.addEventListener("pointerenter", enter);
      el.addEventListener("pointerleave", leave);
    }
    const down = (e: PointerEvent) => {
      if (!mq.matches || (e.target as HTMLElement).closest("a,button")) return;
      drag = { x: e.clientX, base };
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      base = drag.base + (e.clientX - drag.x) / 260;
    };
    const up = () => {
      drag = null;
    };
    root.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      mq.removeEventListener("change", clear);
      for (const el of els) {
        el.removeEventListener("pointerenter", enter);
        el.removeEventListener("pointerleave", leave);
        el.removeEventListener("pointerenter", onEnter);
        el.removeEventListener("pointerleave", onLeave);
        el.removeEventListener("focusin", onEnter);
        el.removeEventListener("focusout", onLeave);
      }
      root.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      vel = 0;
    };
  }, []);

  return (
    <div className="orb" ref={rootRef} data-cursor="drag">
      <div className="orb__ring" aria-hidden="true" />
      <div className="orb__ring orb__ring--2" aria-hidden="true" />
      <div className="orb__core">{core}</div>
      {/* Kompyuterda `display: contents` (orbita), telefonda suriladigan koloda */}
      <div className="orb__deck" ref={deckRef}>
        {items.map((it, i) => (
          <div className="orb__item" key={i} style={{ ["--i" as string]: i }}>
            {it}
          </div>
        ))}
      </div>
      <div className="orb__nav" aria-hidden="true">
        <span className="orb__count">
          {String(active + 1).padStart(2, "0")}
          <i>/ {String(items.length).padStart(2, "0")}</i>
        </span>
        <span className="orb__dots">
          {items.map((_, i) => (
            <button
              key={i}
              type="button"
              tabIndex={-1}
              data-on={i === active ? "1" : undefined}
              onClick={() => goTo(i)}
            />
          ))}
        </span>
        <span className="orb__swipe">swipe →</span>
      </div>
    </div>
  );
}
