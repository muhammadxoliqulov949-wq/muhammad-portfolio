"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/ui/Icon";
import type { Locale } from "@/lib/i18n-core";

/**
 * Telefon uchun pastki "dock" — ilovalardagidek suzuvchi shisha panel.
 * Faol bo'lim avtomatik belgilanadi, ko'rsatkich (blob) uning ostiga
 * siljiydi. "Aloqa" — asosiy chaqiruv tugmasi (eski MobileCTA o'rnida).
 * Faqat kichik ekranda ko'rinadi (CSS: .mdock).
 */
type Item = { id: string; icon: Parameters<typeof Icon>[0]["name"]; label: Record<Locale, string> };

const ITEMS: Item[] = [
  { id: "home", icon: "rocket", label: { uz: "Bosh", en: "Home", ru: "Главная" } },
  { id: "work", icon: "layers", label: { uz: "Ishlar", en: "Work", ru: "Работы" } },
  { id: "about", icon: "sparkle", label: { uz: "Men", en: "About", ru: "Обо мне" } },
  { id: "life", icon: "star", label: { uz: "Hayot", en: "Life", ru: "Жизнь" } },
  { id: "wall", icon: "pen", label: { uz: "Devor", en: "Wall", ru: "Стена" } },
  { id: "contact", icon: "mail", label: { uz: "Aloqa", en: "Talk", ru: "Связь" } },
];

export default function MobileDock({ locale }: { locale: Locale }) {
  const [active, setActive] = useState("home");
  const [shown, setShown] = useState(false);
  const barRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const els = ITEMS.map((it) => document.getElementById(it.id)).filter((e): e is HTMLElement => Boolean(e));
    let raf = 0;
    const tick = () => {
      raf = 0;
      // Ekran o'rtasidan yuqoridagi eng oxirgi bo'lim — faol
      const line = window.innerHeight * 0.45;
      let cur = "home";
      for (const el of els) if (el.getBoundingClientRect().top <= line) cur = el.id;
      setActive(cur);
      setShown(window.scrollY > 240);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    tick();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Telefonni qiyshaytirsa — hero portreti va kartalar biroz og'adi (giroskop).
  // Giroskop bo'lmasa (yoki iOS ruxsat bermasa) — scroll bilan yengil og'ish.
  useEffect(() => {
    if (!window.matchMedia("(max-width: 39.99rem)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    let raf = 0;
    let tx = 0;
    let ty = 0;
    let gyro = false;
    const flush = () => {
      raf = 0;
      root.style.setProperty("--tx", tx.toFixed(3));
      root.style.setProperty("--ty", ty.toFixed(3));
    };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      gyro = true;
      tx = Math.max(-1, Math.min(1, e.gamma / 25));
      ty = Math.max(-1, Math.min(1, (e.beta - 45) / 25));
      if (!raf) raf = requestAnimationFrame(flush);
    };
    const onScroll = () => {
      if (gyro) return;
      ty = Math.max(-1, Math.min(1, window.scrollY / 500));
      if (!raf) raf = requestAnimationFrame(flush);
    };
    window.addEventListener("deviceorientation", onTilt);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("deviceorientation", onTilt);
      window.removeEventListener("scroll", onScroll);
      root.style.removeProperty("--tx");
      root.style.removeProperty("--ty");
    };
  }, []);

  // Blob faol tugma ostiga siljiydi
  useEffect(() => {
    const bar = barRef.current;
    const btn = bar?.querySelector<HTMLElement>(`[data-id="${active}"]`);
    if (!bar || !btn) return;
    bar.style.setProperty("--bx", `${btn.offsetLeft}px`);
    bar.style.setProperty("--bw", `${btn.offsetWidth}px`);
  }, [active, shown]);

  const go = (id: string) => {
    navigator.vibrate?.(8);
    if (id === "home") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const ev = new CustomEvent("p2p:goto", { detail: id, cancelable: true });
    if (window.dispatchEvent(ev)) document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <nav className="mdock" ref={barRef} data-shown={shown ? "1" : undefined} aria-label="Bo'limlar">
      <span className="mdock__blob" aria-hidden="true" />
      {ITEMS.map((it) => (
        <button
          key={it.id}
          type="button"
          data-id={it.id}
          className="mdock__btn"
          data-cta={it.id === "contact" ? "1" : undefined}
          aria-current={active === it.id ? "true" : undefined}
          tabIndex={shown ? 0 : -1}
          onClick={() => go(it.id)}
        >
          <Icon name={it.icon} size={18} />
          <span>{it.label[locale]}</span>
        </button>
      ))}
    </nav>
  );
}
