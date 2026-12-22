"use client";

import { useEffect, useRef } from "react";

/**
 * Marquee — ikki qator ulkan matn, qarama-qarshi yo'nalishda oqadi.
 * Scroll tezligi oqimni tezlashtiradi va qatorni qiyshaytiradi (skew),
 * scroll yo'nalishi o'zgarsa oqim ham burilib ketadi.
 */
export default function Marquee({ words }: { words: string[] }) {
  const rows = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let last = window.scrollY;
    let vel = 0;
    let dir = 1;
    const x = [0, 0];

    const tick = () => {
      const y = window.scrollY;
      const dy = y - last;
      last = y;
      vel += (dy - vel) * 0.12;
      if (Math.abs(dy) > 1) dir = dy > 0 ? 1 : -1;
      const speed = 0.045 + Math.min(Math.abs(vel) * 0.012, 0.9);
      const skew = Math.max(-12, Math.min(12, vel * -0.25));

      rows.current.forEach((el, i) => {
        if (!el) return;
        const sign = i === 0 ? -1 : 1;
        x[i] += speed * dir * sign;
        // Har satr ikki nusxa — -50%..0 oralig'ida aylanadi.
        if (x[i] <= -50) x[i] += 50;
        if (x[i] > 0) x[i] -= 50;
        el.style.transform = `translate3d(${x[i]}%,0,0) skewX(${skew}deg)`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const line = words.map((w) => `${w} → `).join("");

  return (
    <div className="mq" aria-hidden>
      {[0, 1].map((i) => (
        <div key={i} className={`mq__row mq__row--${i}`}>
          <div className="mq__track" ref={(el) => void (rows.current[i] = el)}>
            {[0, 1, 2, 3].map((k) => (
              <span key={k}>{line}</span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
