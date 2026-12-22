"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import * as sfx from "./sfx";

const GLYPHS = "!<>-_/[]{}=+*^?#01";

/** Matn bir lahza "shifr" belgilariga aylanib, chapdan o'ngga ochiladi. */
const CODE = "{}[]<>/=;:_01$#&*+";

/**
 * "Kompilyatsiya": matn avval tasodifiy kod belgilari bo'lib turadi, keyin
 * harflar chapdan o'ngga o'z joyiga tushadi. Har harf o'z kengligida qulflanadi —
 * shuning uchun qator siljimaydi. Oxirida asl matn qaytariladi (span'larsiz).
 */
function compile(el: HTMLElement) {
  if (el.dataset.compiled || el.children.length) return;
  el.dataset.compiled = "1";
  const text = el.textContent ?? "";
  el.setAttribute("aria-label", text);
  el.textContent = "";
  const cells: Array<{ span: HTMLSpanElement; ch: string }> = [];
  for (const word of text.split(/(\s+)/)) {
    if (!word) continue;
    if (/^\s+$/.test(word)) {
      el.append(document.createTextNode(word));
      continue;
    }
    const w = document.createElement("span");
    w.className = "cw";
    w.setAttribute("aria-hidden", "true");
    for (const ch of Array.from(word)) {
      const c = document.createElement("span");
      c.className = "cc";
      c.textContent = ch;
      w.append(c);
      cells.push({ span: c, ch });
    }
    el.append(w);
  }
  for (const c of cells) c.span.style.width = `${c.span.getBoundingClientRect().width}px`;
  const start = performance.now();
  const dur = Math.min(1400, 380 + cells.length * 22);
  const frame = (now: number) => {
    const p = Math.min(1, (now - start) / dur);
    cells.forEach((c, i) => {
      const done = p >= (i + 1) / cells.length;
      c.span.textContent = done ? c.ch : CODE[(Math.random() * CODE.length) | 0];
      c.span.dataset.raw = done ? "" : "1";
    });
    if (p < 1) requestAnimationFrame(frame);
    else {
      el.textContent = text;
      el.removeAttribute("aria-label");
    }
  };
  requestAnimationFrame(frame);
}

function scramble(el: HTMLElement) {
  if (el.dataset.busy || el.children.length > 0) return;
  const final = el.dataset.text ?? (el.dataset.text = el.textContent ?? "");
  if (!final.trim()) return;
  el.dataset.busy = "1";
  // Kenglik qotiriladi — harflar almashganda atrofdagilar siljimaydi.
  const w = el.getBoundingClientRect().width;
  if (getComputedStyle(el).display === "inline") el.style.display = "inline-block";
  el.style.width = `${w}px`;
  el.style.whiteSpace = "nowrap";
  const start = performance.now();
  const dur = 480;
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / dur);
    const n = Math.floor(p * final.length);
    el.textContent =
      final.slice(0, n) + final.slice(n).replace(/\S/g, () => GLYPHS[(Math.random() * GLYPHS.length) | 0]);
    if (p < 1) requestAnimationFrame(step);
    else {
      el.textContent = final;
      el.style.width = "";
      delete el.dataset.busy;
    }
  };
  requestAnimationFrame(step);
}

/**
 * Motion — saytning "premium his" qatlami (bitta client chegara):
 *  - Lenis silliq scroll, GSAP ticker bilan sinxron;
 *  - [data-reveal]      → pastdan yumshoq kirish;
 *  - [data-parallax="n"] → scroll'ga bog'langan siljish (n = tezlik);
 *  - [data-words]       → matn so'zma-so'z "yonadi" (scrub);
 *  - [data-tone]        → bo'limga kirganda butun sahifa foni iliq tusga o'tadi;
 *  - .sx__index va menyu → "shifr"dan ochiladigan matn (scramble);
 *  - [data-weight]      → harflar kursorga yaqinlashganda ingichkalashadi;
 *  - [data-float]       → hover'da kursor ortidan suzuvchi rasm;
 *  - kontekstli kursor va magnit tugmalar (faqat sichqoncha qurilmalarida).
 * `prefers-reduced-motion` yoqilgan bo'lsa hammasi o'chadi — kontent darhol ko'rinadi.
 */
export default function Motion() {
  const dot = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // Silliq scroll + kursor — bir marta.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    document.documentElement.classList.add("lenis-on");

    // Ichki havolalar (#work) Lenis orqali silliq o'tadi.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href*='#']");
      if (!a) return;
      const url = new URL(a.href, location.href);
      if (url.pathname !== location.pathname || !url.hash) return;
      const el = document.querySelector(url.hash);
      if (!el) return;
      e.preventDefault();
      lenis.scrollTo(el as HTMLElement, { offset: -72 });
      history.replaceState(null, "", url.hash);
    };
    document.addEventListener("click", onClick);

    // Terminal kabi joylardan "bo'limga o't" so'rovi.
    const onGoto = (e: Event) => {
      const el = document.getElementById((e as CustomEvent<string>).detail);
      if (!el) return;
      e.preventDefault();
      lenis.scrollTo(el, { offset: -72 });
    };
    window.addEventListener("p2p:goto", onGoto);

    // Kursor
    const fine = window.matchMedia("(pointer: fine)").matches;
    const c = dot.current;
    let cleanupCursor = () => {};
    if (fine && c) {
      document.documentElement.classList.add("has-cursor");
      const xTo = gsap.quickTo(c, "x", { duration: 0.35, ease: "power3" });
      const yTo = gsap.quickTo(c, "y", { duration: 0.35, ease: "power3" });

      // Suzuvchi rasm: [data-float] ustida kursor ortidan ergashadi, tezlikka qarab og'adi.
      const fl = document.createElement("div");
      fl.className = "float-img";
      fl.setAttribute("aria-hidden", "true");
      const img = document.createElement("img");
      img.alt = "";
      fl.append(img);
      document.body.append(fl);
      const fx = gsap.quickTo(fl, "x", { duration: 0.6, ease: "power3" });
      const fy = gsap.quickTo(fl, "y", { duration: 0.6, ease: "power3" });
      let lastX = 0;

      const move = (e: PointerEvent) => {
        xTo(e.clientX);
        yTo(e.clientY);
        const t = e.target as HTMLElement;
        const hot = t.closest("a, button, [data-cursor]");
        const float = t.closest<HTMLElement>("[data-float]");
        c.dataset.state = float ? "view" : hot ? (hot.getAttribute("data-cursor") ?? "link") : "";

        fx(e.clientX);
        fy(e.clientY);
        if (float?.dataset.float) {
          if (img.getAttribute("src") !== float.dataset.float) img.src = float.dataset.float;
          fl.dataset.on = "1";
          const vx = e.clientX - lastX;
          gsap.to(fl, { rotation: Math.max(-14, Math.min(14, vx * 0.6)), duration: 0.5, overwrite: "auto" });
        } else delete fl.dataset.on;
        lastX = e.clientX;
      };
      const leave = () => {
        c.dataset.state = "hidden";
        delete fl.dataset.on;
      };
      window.addEventListener("pointermove", move);
      document.addEventListener("pointerleave", leave);
      // Scroll paytida kursor ostidagi element o'zgaradi — rasm yashiriladi.
      const hideFloat = () => delete fl.dataset.on;
      window.addEventListener("scroll", hideFloat, { passive: true });

      // Magnit tugmalar: kursor yaqinlashsa tugma unga tortiladi.
      const pulled = new WeakSet<HTMLElement>();
      const magnet = (e: PointerEvent) => {
        document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
          const b = el.getBoundingClientRect();
          const dx = e.clientX - (b.left + b.width / 2);
          const dy = e.clientY - (b.top + b.height / 2);
          const near = Math.hypot(dx, dy) < Math.max(b.width, b.height) * 0.9;
          if (near && !pulled.has(el)) {
            pulled.add(el);
            sfx.hover();
          } else if (!near) pulled.delete(el);
          gsap.to(el, {
            x: near ? dx * 0.3 : 0,
            y: near ? dy * 0.4 : 0,
            duration: near ? 0.4 : 0.8,
            ease: near ? "power3.out" : "elastic.out(1, 0.4)",
            overwrite: "auto",
          });
        });
      };
      window.addEventListener("pointermove", magnet);

      cleanupCursor = () => {
        window.removeEventListener("pointermove", magnet);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("scroll", hideFloat);
        document.removeEventListener("pointerleave", leave);
        document.documentElement.classList.remove("has-cursor");
        fl.remove();
      };
    }

    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("p2p:goto", onGoto);
      gsap.ticker.remove(raf);
      lenis.destroy();
      document.documentElement.classList.remove("lenis-on");
      cleanupCursor();
    };
  }, []);

  // Scroll animatsiyalari — har sahifa almashganda qayta bog'lanadi.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    gsap.registerPlugin(ScrollTrigger);

    let mm: gsap.MatchMedia | undefined;
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
        gsap.from(el, {
          y: 48,
          opacity: 0,
          duration: 1,
          ease: "power3.out",
          delay: Number(el.dataset.reveal) || 0,
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
        });
      });

      gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((el) => {
        const speed = Number(el.dataset.parallax) || 0.15;
        gsap.fromTo(
          el,
          { yPercent: speed * 60 },
          {
            yPercent: -speed * 60,
            ease: "none",
            scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true },
          },
        );
      });

      // Rasmlar pastdan "pardadek" ochiladi.
      gsap.utils.toArray<HTMLElement>("[data-clip]").forEach((el, i) => {
        gsap.fromTo(
          el,
          { clipPath: "inset(100% 0% 0% 0% round 14px)" },
          {
            clipPath: "inset(0% 0% 0% 0% round 14px)",
            duration: 1.4,
            ease: "expo.out",
            delay: i * 0.12,
            scrollTrigger: { trigger: el, start: "top 85%", once: true },
          },
        );
      });

      // Gorizontal scroll — faqat katta ekranda; mobil'da oddiy ustun.
      mm = gsap.matchMedia();
      mm.add("(min-width: 64rem)", () => {
        gsap.utils.toArray<HTMLElement>("[data-hscroll]").forEach((section) => {
          const track = section.querySelector<HTMLElement>(".hz__track");
          const bar = section.querySelector<HTMLElement>(".hz__bar i");
          if (!track) return;
          const dist = () => Math.max(0, track.scrollWidth - window.innerWidth);
          gsap.to(track, {
            x: () => -dist(),
            ease: "none",
            scrollTrigger: {
              trigger: section,
              start: "top top",
              end: () => `+=${dist()}`,
              pin: true,
              scrub: 0.8,
              invalidateOnRefresh: true,
              onUpdate: (st) => bar && gsap.set(bar, { scaleX: st.progress }),
            },
          });
        });
      });

      gsap.utils.toArray<HTMLElement>("[data-words]").forEach((el) => {
        const words = el.querySelectorAll(".w");
        gsap.fromTo(
          words,
          { opacity: 0.14 },
          {
            opacity: 1,
            stagger: 0.06,
            ease: "none",
            scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 45%", scrub: true },
          },
        );
      });
    });

    // Scramble: ko'ringanda bir marta va har hover'da.
    const scrambles = Array.from(
      document.querySelectorAll<HTMLElement>(".sx__index, .case__label, .site-header__link, [data-scramble]"),
    );
    const onEnter = (e: Event) => scramble(e.currentTarget as HTMLElement);
    scrambles.forEach((el) => el.addEventListener("pointerenter", onEnter));
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          scramble(en.target as HTMLElement);
          io.unobserve(en.target);
        }),
      { rootMargin: "0px 0px -12% 0px" },
    );
    scrambles.filter((el) => !el.closest(".site-header")).forEach((el) => io.observe(el));

    // Kompilyatsiya sarlavhalari va build log qatorlari — ko'ringanda bir marta.
    const reveal = new IntersectionObserver(
      (entries) =>
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          const el = en.target as HTMLElement;
          if (el.matches("[data-compile]")) compile(el);
          else el.dataset.on = "1";
          reveal.unobserve(el);
        }),
      { rootMargin: "0px 0px -18% 0px" },
    );
    document.querySelectorAll<HTMLElement>("[data-compile]").forEach((el) => reveal.observe(el));
    document.querySelectorAll<HTMLElement>("[data-log]").forEach((log) => {
      log.dataset.armed = "1";
      log.querySelectorAll<HTMLElement>(".log__line").forEach((line, i) => {
        line.style.setProperty("--i", String(i % 4));
        reveal.observe(line);
      });
    });

    // Tone: [data-tone] bo'limi ekranda — butun sahifa foni iliq tusga o'tadi.
    const root = document.documentElement;
    const tones = gsap.utils.toArray<HTMLElement>("[data-tone]").map((el) =>
      ScrollTrigger.create({
        trigger: el,
        start: "top 55%",
        end: "bottom 45%",
        onToggle: (st) => {
          if (st.isActive) root.dataset.tone = el.dataset.tone;
          else if (root.dataset.tone === el.dataset.tone) delete root.dataset.tone;
        },
      }),
    );

    // Variable weight: [data-weight] harflari kursorga yaqinlashganda ingichkalashadi.
    let offWeight = () => {};
    if (window.matchMedia("(pointer: fine)").matches) {
      const groups = Array.from(document.querySelectorAll<HTMLElement>("[data-weight]")).map((el) => ({
        el,
        base: Number(el.dataset.weight) || 800,
        chars: Array.from(el.querySelectorAll<HTMLElement>(".vw")),
        active: false,
      }));
      const onMove = (e: PointerEvent) => {
        for (const g of groups) {
          const r = g.el.getBoundingClientRect();
          const inside = e.clientX > r.left - 160 && e.clientX < r.right + 160 && e.clientY > r.top - 160 && e.clientY < r.bottom + 160;
          if (!inside && !g.active) continue;
          g.active = inside;
          for (const ch of g.chars) {
            const b = ch.getBoundingClientRect();
            const d = Math.hypot(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2));
            const near = inside ? Math.max(0, 1 - d / 340) : 0;
            gsap.to(ch, { fontWeight: Math.round(g.base - near * 640), duration: 0.5, ease: "power2.out", overwrite: "auto" });
          }
        }
      };
      window.addEventListener("pointermove", onMove);
      offWeight = () => window.removeEventListener("pointermove", onMove);
    }

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh);
    return () => {
      window.removeEventListener("load", refresh);
      scrambles.forEach((el) => el.removeEventListener("pointerenter", onEnter));
      io.disconnect();
      reveal.disconnect();
      tones.forEach((t) => t.kill());
      delete root.dataset.tone;
      offWeight();
      mm?.revert();
      ctx.revert();
    };
  }, [pathname]);

  return <div ref={dot} className="cursor" aria-hidden data-state="hidden" />;
}
