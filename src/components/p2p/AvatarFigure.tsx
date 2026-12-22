import type { Mood } from "./avatar-script";

/**
 * Mini Muhammad — 3D o'yinchoq-figura (foydalanuvchining o'z avatar rasmlari).
 *
 * Har bir kayfiyat — alohida tayyorlangan kadr (`public/avatar/m-*.webp`,
 * tana + yuz ifodasi). Hammasi ustma-ust turadi, faqat keraklisi ko'rinadi:
 * almashganda miltillamaydi. Gapirganda og'zi ochiq kadr bilan navbatlashadi.
 * `view` — oldi / yon / orqa (sayt qurayotganda orqasi bilan turadi).
 */

export type View = "front" | "side" | "back";

const FRAME: Record<Mood, string> = {
  idle: "m-idle",
  happy: "m-smile",
  think: "m-think",
  wow: "m-wow",
  wink: "m-wink",
  sad: "m-angry",
  laugh: "m-laugh",
  wave: "m-excited",
  point: "m-cool",
  listen: "m-smile",
  cool: "m-cool",
  sleepy: "m-sleepy",
  determined: "m-determined",
};

const ALL = [...new Set(Object.values(FRAME)), "side", "back"];
const TALK = "m-excited";

export default function AvatarFigure({
  mood,
  talking,
  view = "front",
  eager = false,
}: {
  mood: Mood;
  talking: boolean;
  view?: View;
  eager?: boolean;
}) {
  const active = view === "front" ? FRAME[mood] : view;
  return (
    <span className="avf" data-mood={mood} data-view={view} data-talk={talking ? "1" : undefined} aria-hidden="true">
      <span className="avf__shadow" />
      <span className="avf__body">
        {ALL.map((f) => (
          // eslint-disable-next-line @next/next/no-img-element -- shaffof kadrlar, optimizatsiya shart emas
          <img
            key={f}
            src={`/avatar/${f}.webp`}
            alt=""
            draggable={false}
            loading={eager || f === active ? "eager" : "lazy"}
            decoding="async"
            className="avf__frame"
            data-on={f === active ? "1" : undefined}
            data-talk-frame={view === "front" && f === TALK && f !== active ? "1" : undefined}
          />
        ))}
        <span className="avf__fx avf__fx--think" />
        <span className="avf__fx avf__fx--zzz">z z z</span>
        <span className="avf__fx avf__fx--spark" />
      </span>
    </span>
  );
}
