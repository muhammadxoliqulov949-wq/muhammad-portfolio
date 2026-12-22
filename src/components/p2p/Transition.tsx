"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import * as sfx from "./sfx";

/**
 * Transition — sahifalar orasida urg'u rangidagi parda.
 *
 * Ichki havola bosilganda parda pastdan ko'tarilib ekranni yopadi (manzil
 * kichik mono yozuvda ko'rinadi), yangi sahifa yuklangach yuqoriga chiqib ketadi.
 * Tashqi havolalar, yangi oyna, xuddi shu sahifa va #anchor'lar tegilmaydi.
 * reduced-motion'da o'chadi.
 */
type Phase = "idle" | "cover" | "reveal";

export default function Transition() {
  const router = useRouter();
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const [label, setLabel] = useState("");
  const pending = useRef<string | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      if (/^\/(api|admin)(\/|$)/.test(url.pathname)) return;
      e.preventDefault();
      pending.current = url.pathname;
      setLabel(url.pathname);
      setPhase("cover");
      sfx.whoosh();
      window.setTimeout(() => router.push(url.pathname + url.search + url.hash), 520);
      // Xavfsizlik: navigatsiya biror sababdan bo'lmasa, parda ochiladi.
      window.setTimeout(() => {
        if (pending.current !== url.pathname) return;
        pending.current = null;
        setPhase("reveal");
        window.setTimeout(() => setPhase("idle"), 800);
      }, 5000);
    };
    // capture: Next <Link>'dan oldin ushlaymiz — u defaultPrevented'ni ko'rib o'zi to'xtaydi.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);

  // Yangi sahifa render bo'ldi → parda yuqoriga chiqadi.
  useEffect(() => {
    if (!pending.current || pending.current !== pathname) return;
    pending.current = null;
    const t1 = window.setTimeout(() => setPhase("reveal"), 120);
    const t2 = window.setTimeout(() => setPhase("idle"), 900);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [pathname]);

  return (
    <div className="curtain" data-phase={phase} aria-hidden>
      <span className="curtain__label">→ {label}</span>
    </div>
  );
}
