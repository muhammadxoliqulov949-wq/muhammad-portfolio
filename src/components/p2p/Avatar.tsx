"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Locale } from "@/lib/i18n-core";
import AvatarFigure, { type View } from "./AvatarFigure";
import type { AvatarWorld, Rect } from "./avatar3d";
import {
  LANG_TAG,
  WAKE,
  avatarText,
  offlineAnswer,
  parseReply,
  type Action,
  type Mood,
} from "./avatar-script";
import type { PlayEvent } from "./game";
import * as sfx from "./sfx";

/**
 * Mini Muhammad — saytning tirik gidi.
 *
 * - Birinchi tashrifda (bosh sahifa) katta sahnada salomlashadi, saytni
 *   tanishtiradi va mehmonni bug ovi o'yiniga olib kiradi.
 * - So'ng chap pastki burchakka "o'tiradi": o'yin voqealariga emotsiya
 *   bilan javob beradi, vaqti-vaqti bilan sir ochadi.
 * - Bosilsa — suhbat oynasi (AI, /api/avatar). Mikrofon yoqilsa, hamma
 *   gapni brauzerning o'zida tinglaydi, lekin faqat "Muhammad" deb
 *   chaqirilganda javob beradi; serverga faqat ismdan keyingi savol ketadi.
 */

type Phase = "off" | "stage" | "dock";
type Msg = { role: "user" | "assistant"; content: string };
type Bubble = { id: number; text: string } | null;

type Rec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
};
type RecCtor = new () => Rec;

const STORE = "p2p-avatar";
/**
 * true — kod bilan yasalgan Three.js figura (avatar3d.ts);
 * false — 3D render rasmlardan yig'ilgan figura (AvatarFigure). Hozir rasmlisi.
 */
const USE_3D = false;
const SECTIONS: Partial<Record<Action, string>> = {
  work: "work",
  about: "about",
  log: "log",
  wall: "wall",
  contact: "contact",
};

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)]!;

function getRec(): RecCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

type Saved = { intro?: boolean; voice?: boolean; hidden?: boolean };
function readSaved(): Saved {
  try {
    return (JSON.parse(localStorage.getItem(STORE) ?? "{}") as Saved) ?? {};
  } catch {
    return {};
  }
}
function save(patch: Saved) {
  try {
    localStorage.setItem(STORE, JSON.stringify({ ...readSaved(), ...patch }));
  } catch {
    /* private mode */
  }
}

/** Ovoz: o'zbekcha ovoz bo'lmasa — turkcha (lotin o'zbek matnini yaxshi o'qiydi). */
function pickVoice(locale: Locale): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === "undefined") return null;
  const voices = speechSynthesis.getVoices();
  const want = locale === "uz" ? ["uz", "tr"] : locale === "ru" ? ["ru"] : ["en"];
  for (const w of want) {
    const v = voices.find((x) => x.lang.toLowerCase().startsWith(w));
    if (v) return v;
  }
  return null;
}

function goto(id: string, push: (href: string) => void) {
  if (window.location.pathname !== "/") {
    push(`/#${id}`);
    return;
  }
  const ev = new CustomEvent("p2p:goto", { detail: id, cancelable: true });
  if (window.dispatchEvent(ev)) document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
}

/* ---------------- Sayt "qurilishi" ---------------- */
/** Tanishuvda bo'limlar chizma (blueprint) holatidan birma-bir "quriladi". */
const BUILD_EXTRA: Record<string, string[]> = { home: [".site-header"], about: ["#life"], contact: ["footer"] };

function blueprint(on: boolean) {
  const html = document.documentElement;
  if (on) {
    html.dataset.build = "1";
    // Hero va header darhol ko'rinadi (birinchi taassurot + tez LCP);
    // qolgan bo'limlar chizma holatida, avatar ularni qurib chiqadi.
    for (const q of ["#home", ".site-header"]) document.querySelector(q)?.setAttribute("data-built", "1");
    return;
  }
  delete html.dataset.build;
  document.querySelectorAll("[data-built]").forEach((el) => el.removeAttribute("data-built"));
}

const PIECES =
  "h1,h2,h3,h4,p,li,img,svg,figure,button,a,input,textarea,pre,blockquote,[class*='__card'],[class*='__cover'],[class*='__stat']";

/**
 * Bo'limni "yig'ish": bo'lakchalar avatarning qo'lidan uchib chiqib,
 * aylanib, o'z joyiga tushadi (Web Animations API).
 */
function buildSection(id: string, from: { x: number; y: number } | null) {
  const targets = [document.getElementById(id), ...(BUILD_EXTRA[id] ?? []).map((q) => document.querySelector(q))];
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const el of targets) {
    if (!el) continue;
    const already = el.hasAttribute("data-built"); // hero — allaqachon ko'rinib turibdi
    el.setAttribute("data-built", "1");
    if (reduce || !from || already) continue;
    const vh = window.innerHeight;
    const all = Array.from(el.querySelectorAll<HTMLElement>(PIECES));
    const pieces = all
      .filter((n) => !all.some((o) => o !== n && o.contains(n))) // faqat eng tashqi bo'laklar
      .filter((n) => {
        const r = n.getBoundingClientRect();
        return r.width > 0 && r.bottom > -vh * 0.2 && r.top < vh * 1.2;
      })
      .slice(0, 48);
    pieces.forEach((n, i) => {
      const r = n.getBoundingClientRect();
      const dx = from.x - (r.left + r.width / 2);
      const dy = from.y - (r.top + r.height / 2);
      const rot = (i % 2 ? 1 : -1) * (25 + ((i * 37) % 60));
      n.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(0.05) rotate(${rot}deg)`, opacity: 0, filter: "blur(6px)" },
          { opacity: 1, offset: 0.45 },
          { transform: "translate(0,0) scale(1.06) rotate(0deg)", filter: "blur(0)", offset: 0.8 },
          { transform: "none", opacity: 1, filter: "none" },
        ],
        { duration: 900, delay: 60 + i * 45, easing: "cubic-bezier(.2,.9,.25,1.15)", fill: "backwards" },
      );
    });
  }
}

function showSection(id: string) {
  if (id === "home") {
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  const ev = new CustomEvent("p2p:goto", { detail: id, cancelable: true });
  if (window.dispatchEvent(ev)) document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function runAction(a: Action | null | undefined, push: (href: string) => void) {
  if (!a) return;
  const section = SECTIONS[a];
  if (section) goto(section, push);
  else if (a === "bug") window.dispatchEvent(new Event("p2p:bug-now"));
  else if (a === "terminal") window.dispatchEvent(new Event("p2p:terminal"));
}

/** Matnni harflab ochadi — gapirish bilan taxminan bir tezlikda. */
function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => {
      setN((v) => {
        if (v >= text.length) {
          window.clearInterval(t);
          return v;
        }
        return v + 1;
      });
    }, 30);
    return () => window.clearInterval(t);
  }, [text]);
  return (
    <>
      <span>{text.slice(0, n)}</span>
      <span className="avt-ghost" aria-hidden="true">
        {text.slice(n)}
      </span>
    </>
  );
}

export default function Avatar({ locale }: { locale: Locale }) {
  const copy = avatarText(locale);
  const pathname = usePathname();
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>("off");
  const [leaving, setLeaving] = useState(false);
  const [mood, setMood] = useState<Mood>("idle");
  const [view, setView] = useState<View>("front");
  const [talking, setTalking] = useState(false);
  const [bubble, setBubble] = useState<Bubble>(null);
  const [choices, setChoices] = useState(false);
  const [step, setStep] = useState(0);
  const [voice, setVoice] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [chat, setChat] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [live, setLive] = useState("");
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [awaiting, setAwaiting] = useState(false);
  const [canHear, setCanHear] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const voiceRef = useRef(false);
  const runRef = useRef(0);
  const stopSpeech = useRef<(() => void) | null>(null);
  // Sifatli ovoz (ElevenLabs, /api/avatar/voice). null — hali noma'lum,
  // false — serverda kalit yo'q: brauzer ovozi ishlatiladi.
  const cloudVoice = useRef<boolean | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const moodTimer = useRef(0);
  const bubbleTimer = useRef(0);
  const recRef = useRef<Rec | null>(null);
  const pausedRef = useRef(false);
  const listenRef = useRef(false);
  const awaitUntil = useRef(0);
  const askRef = useRef<(q: string) => void>(() => {});
  const chatRef = useRef(false);
  const busyRef = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);
  const quipCount = useRef(0);
  const flowRef = useRef(false); // tanishuv oqimi davomida reaksiyalar jim
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<AvatarWorld | null>(null);
  const followRef = useRef<HTMLDivElement>(null);
  const figRef = useRef<HTMLDivElement>(null);
  const chatBoxRef = useRef<HTMLElement>(null);
  const [ready3d, setReady3d] = useState(false);

  useEffect(() => {
    voiceRef.current = voice;
  }, [voice]);
  useEffect(() => {
    listenRef.current = listening;
  }, [listening]);
  useEffect(() => {
    chatRef.current = chat;
  }, [chat]);
  useEffect(() => {
    busyRef.current = busy || talking;
  }, [busy, talking]);

  /* ---------------- Tinglash: pauza / davom ---------------- */
  const pauseRec = useCallback(() => {
    pausedRef.current = true;
    try {
      recRef.current?.abort();
    } catch {
      /* allaqachon to'xtagan */
    }
  }, []);
  const resumeRec = useCallback(() => {
    pausedRef.current = false;
    if (!listenRef.current) return;
    try {
      recRef.current?.start();
    } catch {
      /* allaqachon ishlayapti */
    }
  }, []);

  /* ---------------- Gapirish ---------------- */
  const say = useCallback(
    (text: string, m: Mood = "happy", hold = 7000) =>
      new Promise<void>((resolve) => {
        stopSpeech.current?.();
        window.clearTimeout(moodTimer.current);
        window.clearTimeout(bubbleTimer.current);
        setMood(m);
        setTalking(true);
        setBubble({ id: Date.now(), text });

        let done = false;
        let timer = 0;
        const finish = () => {
          if (done) return;
          done = true;
          window.clearTimeout(timer);
          setTalking(false);
          resumeRec();
          moodTimer.current = window.setTimeout(() => setMood(listenRef.current ? "listen" : "idle"), 1800);
          bubbleTimer.current = window.setTimeout(() => {
            if (!chatRef.current) setBubble(null);
          }, hold);
          resolve();
        };
        const ctrl = new AbortController();
        stopSpeech.current = () => {
          ctrl.abort();
          audioRef.current?.pause();
          if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
          finish();
        };

        const est = Math.max(1500, text.length * 58);

        // Brauzerning o'z ovozi (zaxira). Mos til ovozi bo'lmasa ham jim qolmaydi.
        const browserSpeak = () => {
          if (typeof speechSynthesis === "undefined") {
            timer = window.setTimeout(finish, est);
            return;
          }
          const v = pickVoice(locale);
          const u = new SpeechSynthesisUtterance(text);
          if (v) u.voice = v;
          u.lang = v?.lang ?? (locale === "ru" ? "ru-RU" : locale === "en" ? "en-US" : "tr-TR");
          u.pitch = 1.35;
          u.rate = 1.04;
          u.onend = finish;
          u.onerror = finish;
          speechSynthesis.cancel();
          speechSynthesis.speak(u);
          timer = window.setTimeout(finish, est * 2.4 + 3000);
        };

        if (!voiceRef.current) {
          timer = window.setTimeout(finish, est);
        } else {
          pauseRec(); // o'z ovozini o'zi eshitmasin
          if (cloudVoice.current === false) {
            browserSpeak();
          } else {
            fetch("/api/avatar/voice", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ text }),
              signal: ctrl.signal,
            })
              .then(async (r) => {
                if (r.status !== 200) {
                  if (r.status === 204) cloudVoice.current = false;
                  throw new Error("no-voice");
                }
                cloudVoice.current = true;
                const url = URL.createObjectURL(await r.blob());
                const a = audioRef.current ?? (audioRef.current = new Audio());
                a.src = url;
                const end = () => {
                  URL.revokeObjectURL(url);
                  finish();
                };
                a.onended = end;
                a.onerror = end;
                timer = window.setTimeout(end, est * 3 + 8000);
                await a.play();
              })
              .catch(() => {
                if (!ctrl.signal.aborted && !done) browserSpeak();
              });
          }
        }
      }),
    [locale, pauseRec, resumeRec],
  );

  /* ---------------- Boshlang'ich holat ---------------- */
  useEffect(() => {
    const saved = readSaved();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHidden(saved.hidden === true);
    setVoice(saved.voice === true);
    setCanHear(Boolean(getRec()));
    if (!saved.intro && pathname === "/") {
      const t = window.setTimeout(() => setPhase("stage"), 1400);
      return () => window.clearTimeout(t);
    }
    setPhase("dock");
    // Faqat birinchi yuklanishda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ovozlar ro'yxati kech yuklanadi (Chrome)
  useEffect(() => {
    if (typeof speechSynthesis === "undefined") return;
    const warm = () => speechSynthesis.getVoices();
    warm();
    speechSynthesis.addEventListener?.("voiceschanged", warm);
    return () => speechSynthesis.removeEventListener?.("voiceschanged", warm);
  }, []);

  /* ---------------- 3D figura ---------------- */
  useEffect(() => {
    if (!USE_3D || phase === "off" || !canvasRef.current || worldRef.current) return;
    let dead = false;
    let world: AvatarWorld | null = null;
    const canvas = canvasRef.current;
    void import("./avatar3d")
      .then(({ AvatarWorld: W }) => {
        if (dead) return;
        try {
          world = new W(canvas);
        } catch {
          return; // WebGL yo'q — avatar ko'rinmaydi, chat baribir ishlaydi
        }
        worldRef.current = world;
        world.teleport(-80, window.innerHeight - 10, 160);
        world.onFrame((r: Rect) => {
          const el = followRef.current;
          if (!el) return;
          el.style.transform = `translate3d(${(r.x - r.w / 2).toFixed(1)}px, ${(r.y - r.h).toFixed(1)}px, 0)`;
          el.style.width = `${r.w.toFixed(0)}px`;
          el.style.height = `${r.h.toFixed(0)}px`;
          const bw = Math.min(300, window.innerWidth - 16);
          const left = Math.max(8, Math.min(window.innerWidth - bw - 8, r.x - 40));
          el.style.setProperty("--bx", `${(left - (r.x - r.w / 2)).toFixed(0)}px`);
          el.style.setProperty("--bw", `${bw}px`);
        });
        world.start();
        setReady3d(true);
      })
      .catch(() => {});
    const onResize = () => worldRef.current?.resize();
    const onMove = (e: PointerEvent) => worldRef.current?.lookAt(e.clientX, e.clientY);
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      dead = true;
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
    };
  }, [phase]);

  // Rasmli figura kursor tomonga biroz buriladi (--lx/--ly)
  useEffect(() => {
    if (USE_3D) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const el = rootRef.current?.querySelector(".avf");
        const root = rootRef.current;
        if (!el || !root) return;
        const r = el.getBoundingClientRect();
        root.style.setProperty("--lx", Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 400)).toFixed(3));
        root.style.setProperty("--ly", Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.28)) / 300)).toFixed(3));
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(
    () => () => {
      worldRef.current?.dispose();
      worldRef.current = null;
    },
    [],
  );

  useEffect(() => {
    worldRef.current?.setMood(mood);
  }, [mood, ready3d]);
  useEffect(() => {
    worldRef.current?.setTalking(talking);
  }, [talking, ready3d]);

  // Qayerda turadi: sahna, burchak yoki suhbat oynasi yonida
  useEffect(() => {
    const w = worldRef.current;
    if (!w) return;
    w.setVisible(!(phase === "dock" && hidden));
    const homeSize = () => Math.max(100, Math.min(180, window.innerHeight * 0.2));
    if (phase === "stage") {
      w.wander(false);
      w.setAnchor(() => {
        const r = figRef.current?.getBoundingClientRect();
        return r ? { x: r.left + r.width / 2, y: r.bottom - 8, size: r.height } : null;
      });
      return;
    }
    if (phase !== "dock" || hidden) {
      w.wander(false);
      return;
    }
    if (chat) {
      w.wander(false);
      w.setAnchor(() => {
        const r = chatBoxRef.current?.getBoundingClientRect();
        if (!r) return null;
        const s = homeSize();
        if (r.right + s * 0.7 < window.innerWidth) return { x: r.right + s * 0.38, y: window.innerHeight - 10, size: s };
        return { x: window.innerWidth - s * 0.4, y: r.top + 4, size: s * 0.7 };
      });
      return;
    }
    w.setAnchor(() => ({ x: Math.max(52, homeSize() * 0.36), y: window.innerHeight - 10, size: homeSize() }));
    w.wander(true);
  }, [phase, hidden, chat, ready3d]);

  /* ---------------- Tanishuv sahnasi ---------------- */
  const finishIntro = useCallback(() => {
    save({ intro: true });
    blueprint(false);
  }, []);

  // Sahifadan ketsa ham sayt chizma holatida qolib ketmasin
  useEffect(() => () => blueprint(false), []);

  const flyToDock = useCallback(async () => {
    setLeaving(true);
    await wait(650);
    setPhase("dock");
    setLeaving(false);
  }, []);

  const runIntro = useCallback(async () => {
    const token = ++runRef.current;
    const alive = () => runRef.current === token;
    setChoices(false);
    setMood("wave");
    await wait(900);
    for (let i = 0; i < copy.intro.length; i++) {
      if (!alive()) return;
      setStep(i);
      const line = copy.intro[i]!;
      setView(line.view ?? "front");
      const talk = say(line.text, line.mood, 60_000);
      if (line.build === "") {
        await wait(1400);
        if (!alive()) return;
        blueprint(true);
        sfx.whoosh();
      } else if (line.build) {
        const w = worldRef.current;
        const W = window.innerWidth;
        const H = window.innerHeight;
        // Ekran bo'ylab yurib borib, orqa o'girib "quradi"
        w?.goTo(W * (W < 640 ? 0.7 : i % 2 ? 0.8 : 0.68), H * 0.92, Math.min(H * 0.42, 380));
        w?.play("work", 0);
        showSection(line.build);
        await wait(1000);
        if (!alive()) return;
        const sz = w?.size ?? 200;
        const fig = figRef.current?.getBoundingClientRect();
        buildSection(
          line.build,
          w
            ? { x: W * (W < 640 ? 0.7 : i % 2 ? 0.8 : 0.68), y: H * 0.92 - sz * 0.75 }
            : fig
              ? { x: fig.left + fig.width * 0.75, y: fig.top + fig.height * 0.45 } // rasmli figuraning qo'lidan
              : null,
        );
        sfx.chime();
      }
      await talk;
      if (!alive()) return;
      if (line.build) {
        worldRef.current?.play("jump", 900);
        worldRef.current?.setAnchor(() => {
          const r = figRef.current?.getBoundingClientRect();
          return r ? { x: r.left + r.width / 2, y: r.bottom - 8, size: r.height } : null;
        });
      }
      setView("front");
      await wait(450);
    }
    if (alive()) {
      blueprint(false);
      setChoices(true);
      window.clearTimeout(moodTimer.current);
      setMood("wink");
    }
  }, [copy, say]);

  useEffect(() => {
    if (phase !== "stage") return;
    sfx.whoosh();
    // Sahna ochilishi bilan ketma-ketlik boshlanadi
    const t = window.setTimeout(() => void runIntro(), 0);
    const runs = runRef;
    return () => {
      window.clearTimeout(t);
      runs.current++;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const skipIntro = () => {
    runRef.current++;
    stopSpeech.current?.();
    setChoices(false);
    setView("front");
    finishIntro();
    void flyToDock().then(() => say(copy.callMe, "point"));
  };

  const playGame = async () => {
    const token = ++runRef.current;
    const alive = () => runRef.current === token;
    setChoices(false);
    finishIntro();
    flowRef.current = true;
    await flyToDock();
    if (!alive()) {
      flowRef.current = false;
      return;
    }
    window.dispatchEvent(new Event("p2p:bug-now"));
    void say(copy.bugGo, "wow", 20_000);
    const caught = await new Promise<boolean>((resolve) => {
      const on = (e: Event) => {
        if ((e as CustomEvent<PlayEvent>).detail.type === "bug") done(true);
      };
      const t = window.setTimeout(() => done(false), 20_000);
      function done(v: boolean) {
        window.clearTimeout(t);
        window.removeEventListener("p2p:play", on);
        resolve(v);
      }
      window.addEventListener("p2p:play", on);
    });
    flowRef.current = false;
    if (!alive()) return;
    await wait(700);
    await say(caught ? copy.bugYes : copy.bugMiss, caught ? "laugh" : "wink", 2500);
    if (!alive()) return;
    await wait(500);
    await say(copy.callMe, "point");
  };

  const laterIntro = () => {
    runRef.current++;
    setChoices(false);
    finishIntro();
    void flyToDock().then(() => say(copy.callMe, "point"));
  };

  const toggleVoice = () => {
    const next = !voice;
    setVoice(next);
    voiceRef.current = next;
    save({ voice: next });
    if (next) {
      // Telefon brauzerlari ovozni faqat bosishdan keyin ruxsat beradi —
      // shu bosishda audio va nutqni "ochib" qo'yamiz
      const a = audioRef.current ?? (audioRef.current = new Audio());
      a.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
      a.play().catch(() => {});
      if (typeof speechSynthesis !== "undefined") speechSynthesis.speak(new SpeechSynthesisUtterance(""));
    }
    if (!next) stopSpeech.current?.();
    else if (bubble && phase === "stage") void say(bubble.text, mood, 60_000); // joriy gapni ovoz bilan qayta
  };

  /* ---------------- Suhbat ---------------- */
  const ask = useCallback(
    async (q: string) => {
      const text = q.trim().slice(0, 600);
      if (!text || busyRef.current) return;
      busyRef.current = true;
      const history = [...msgs, { role: "user" as const, content: text }].slice(-12);
      while (history.length && history[0]!.role !== "user") history.shift();
      setMsgs(history);
      setBusy(true);
      setLive("");
      stopSpeech.current?.();
      setMood("think");
      setBubble({ id: Date.now(), text: "…" });

      let raw = "";
      try {
        const res = await fetch("/api/avatar", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ locale, messages: history }),
        });
        if (res.status === 429) {
          raw = `{mood:sad} ${copy.tooMany}`;
        } else if (!res.ok || !res.body) {
          raw = "{offline}";
        } else {
          const reader = res.body.getReader();
          const dec = new TextDecoder();
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            raw += dec.decode(value, { stream: true });
            setLive(parseReply(raw).text);
          }
        }
      } catch {
        raw = "{offline}";
      }

      let reply: { text: string; mood: Mood | null; act: Action | null | undefined; move?: string | null };
      if (raw.includes("{offline}") || !parseReply(raw).text) {
        const o = offlineAnswer(text, locale);
        reply = { text: o.text, mood: o.mood, act: o.act };
        raw = `{mood:${o.mood}} ${o.text}`;
      } else {
        reply = parseReply(raw);
      }
      setMsgs([...history, { role: "assistant", content: raw.slice(0, 600) }]);
      setLive("");
      setBusy(false);
      busyRef.current = false;
      if (reply.move) worldRef.current?.play(reply.move as Parameters<AvatarWorld["play"]>[0], 2600);
      await say(reply.text, reply.mood ?? "happy", 9000);
      runAction(reply.act, router.push);
    },
    [copy, locale, msgs, say, router],
  );

  useEffect(() => {
    askRef.current = (q: string) => void ask(q);
  }, [ask]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs, live, chat]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = input;
    setInput("");
    void ask(q);
  };

  /* ---------------- Ovoz bilan chaqirish ---------------- */
  useEffect(() => {
    if (!listening) return;
    const Ctor = getRec();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = LANG_TAG[locale];
    rec.continuous = true;
    rec.interimResults = false;
    let stopped = false;

    const heard = (t: string) => {
      const said = t.trim();
      if (!said) return;
      if (awaitUntil.current > Date.now()) {
        awaitUntil.current = 0;
        setAwaiting(false);
        askRef.current(said);
        return;
      }
      const m = said.match(WAKE);
      if (!m || m.index === undefined) {
        // Eshitdi, lekin unga emas — faqat qiziqib qaraydi
        if (!busyRef.current) {
          setMood("listen");
        }
        return;
      }
      const rest = said
        .slice(m.index + m[0].length)
        .replace(/^[\s,.!?:;—-]+/, "")
        .trim();
      sfx.tick();
      if (rest.split(/\s+/).filter(Boolean).length >= 2) {
        askRef.current(rest);
      } else {
        awaitUntil.current = Date.now() + 9000;
        setAwaiting(true);
        window.setTimeout(() => setAwaiting(false), 9000);
        void say(pick(copy.yes), "listen", 4000);
      }
    };

    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]!;
        if (r.isFinal) heard(r[0].transcript);
      }
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        stopped = true;
        setListening(false);
        void say(copy.micDenied, "sad");
      }
    };
    rec.onend = () => {
      if (stopped || pausedRef.current || document.hidden) return;
      try {
        rec.start();
      } catch {
        /* qayta urinish keyingi voqeada */
      }
    };
    recRef.current = rec;
    pausedRef.current = false;
    try {
      rec.start();
    } catch {
      /* ignore */
    }
    const onVis = () => {
      if (!document.hidden && !pausedRef.current) {
        try {
          rec.start();
        } catch {
          /* ishlayapti */
        }
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stopped = true;
      recRef.current = null;
      document.removeEventListener("visibilitychange", onVis);
      try {
        rec.abort();
      } catch {
        /* ignore */
      }
    };
  }, [listening, locale, copy, say]);

  const toggleListen = () => {
    if (!canHear) {
      void say(copy.noMic, "sad");
      return;
    }
    const next = !listening;
    setListening(next);
    setMood(next ? "listen" : "idle");
    if (next) void say(copy.privacy, "listen", 5000);
  };

  /* ---------------- O'yin voqealariga reaksiya ---------------- */
  useEffect(() => {
    const on = (e: Event) => {
      if (phase !== "dock" || busyRef.current || flowRef.current) return;
      const d = (e as CustomEvent<PlayEvent>).detail;
      if (d.type === "bug") {
        if (Math.random() < 0.45) void say(pick(copy.caught), "laugh", 2500);
        else {
          setMood("laugh");
          window.clearTimeout(moodTimer.current);
          moodTimer.current = window.setTimeout(() => setMood("idle"), 1600);
        }
      } else if (d.type === "found") {
        void say(d.complete ? copy.complete : copy.found, "wow", 3500);
      }
    };
    window.addEventListener("p2p:play", on);
    return () => window.removeEventListener("p2p:play", on);
  }, [phase, copy, say]);

  /* ---------------- Vaqti-vaqti bilan sir ochish ---------------- */
  useEffect(() => {
    if (phase !== "dock" || hidden) return;
    let t = 0;
    const plan = () => {
      t = window.setTimeout(() => {
        if (
          quipCount.current < 3 &&
          !document.hidden &&
          !chatRef.current &&
          !busyRef.current &&
          !document.querySelector(".term[data-open]")
        ) {
          quipCount.current++;
          void say(copy.quips[(quipCount.current * 2 + new Date().getMinutes()) % copy.quips.length]!, "wink", 5000);
        }
        if (quipCount.current < 3) plan();
      }, 45_000 + Math.random() * 30_000);
    };
    plan();
    return () => window.clearTimeout(t);
  }, [phase, hidden, copy, say]);

  /* ---------------- Zerikib uxlab qolish ---------------- */
  const sleepingRef = useRef(false);
  useEffect(() => {
    if (phase !== "dock" || hidden) return;
    let last = Date.now();
    let naps = 0;
    const poke = () => {
      last = Date.now();
    };
    const t = window.setInterval(() => {
      if (sleepingRef.current || naps >= 2 || chatRef.current || busyRef.current || document.hidden) return;
      if (Date.now() - last < 80_000) return;
      naps++;
      sleepingRef.current = true;
      window.clearTimeout(moodTimer.current);
      setMood("sleepy");
      setBubble({ id: Date.now(), text: copy.sleepy });
    }, 10_000);
    window.addEventListener("pointermove", poke, { passive: true });
    window.addEventListener("keydown", poke);
    window.addEventListener("scroll", poke, { passive: true });
    return () => {
      window.clearInterval(t);
      window.removeEventListener("pointermove", poke);
      window.removeEventListener("keydown", poke);
      window.removeEventListener("scroll", poke);
    };
  }, [phase, hidden, copy]);

  // Sahifadan ketganda ovozni to'xtatish
  useEffect(() => () => stopSpeech.current?.(), []);

  /* ---------------- Ko'rinish ---------------- */
  const hide = () => {
    setHidden(true);
    setChat(false);
    setListening(false);
    stopSpeech.current?.();
    save({ hidden: true });
  };
  const show = () => {
    setHidden(false);
    save({ hidden: false });
    void say(pick(copy.yes), "wave", 3000);
  };
  const replay = () => {
    setChat(false);
    setPhase("stage");
  };

  if (phase === "off") return null;

  const shownMsgs = msgs.map((m) => ({ ...m, text: m.role === "assistant" ? parseReply(m.content).text : m.content }));

  return (
    <div className="avt" ref={rootRef}>
      {USE_3D ? <canvas ref={canvasRef} className="avt-canvas" aria-hidden="true" /> : null}
      {phase === "stage" ? (
        <div className="avt-stage" data-leaving={leaving ? "1" : undefined} role="dialog" aria-label={copy.chatTitle}>
          <div className="avt-stage__spot" aria-hidden="true" />
          <div className="avt-stage__inner">
            <div className="avt-stage__fig" ref={figRef} data-view={view}>
              {ready3d ? null : <AvatarFigure mood={mood} talking={talking} view={view} eager />}
            </div>
            <div className="avt-stage__talk">
              <p className="avt-stage__bubble" aria-live="polite">
                {bubble ? <Typed key={bubble.id} text={bubble.text} /> : <span>&nbsp;</span>}
              </p>
              <div className="avt-stage__dots" aria-hidden="true">
                {copy.intro.map((_, i) => (
                  <i key={i} data-on={i <= step ? "1" : undefined} />
                ))}
              </div>
              {choices ? (
                <div className="avt-stage__choices">
                  <button type="button" className="btn btn--accent" onClick={() => void playGame()}>
                    {copy.showMe}
                  </button>
                  <button type="button" className="btn btn--ghost" onClick={laterIntro}>
                    {copy.later}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
          <div className="avt-stage__bar">
            <button type="button" className="avt-chip" onClick={toggleVoice} aria-pressed={voice}>
              {voice ? "🔊 " + copy.voiceOff : "🔈 " + copy.voiceOn}
            </button>
            <button type="button" className="avt-chip" onClick={skipIntro}>
              {copy.skip} →
            </button>
          </div>
        </div>
      ) : null}

      {phase === "dock" && hidden ? (
        <button type="button" className="avt-tab" onClick={show} aria-label={copy.open}>
          <AvatarFigure mood="wave" talking={false} />
        </button>
      ) : null}

      {phase === "dock" && !hidden ? (
        <div className="avt-dock" data-listening={listening ? "1" : undefined}>
          {chat ? (
            <section className="avt-chat" aria-label={copy.chatTitle} ref={chatBoxRef}>
              <header className="avt-chat__head">
                <strong>{copy.chatTitle}</strong>
                <span className="avt-chat__tools">
                  <button type="button" onClick={toggleVoice} aria-pressed={voice} title={voice ? copy.voiceOff : copy.voiceOn}>
                    {voice ? "🔊" : "🔈"}
                  </button>
                  <button
                    type="button"
                    onClick={toggleListen}
                    aria-pressed={listening}
                    data-on={listening ? "1" : undefined}
                    title={listening ? copy.listenOff : copy.listenOn}
                  >
                    🎙
                  </button>
                  <button type="button" onClick={replay} title={copy.replay}>
                    ↺
                  </button>
                  <button type="button" onClick={hide} title={copy.hide}>
                    ⌄
                  </button>
                  <button type="button" onClick={() => setChat(false)} title={copy.close} aria-label={copy.close}>
                    ✕
                  </button>
                </span>
              </header>
              <div className="avt-chat__list" ref={listRef}>
                {shownMsgs.length === 0 ? <p className="avt-chat__hint">{copy.callMe}</p> : null}
                {shownMsgs.map((m, i) => (
                  <p key={i} className={`avt-msg avt-msg--${m.role}`}>
                    {m.text}
                  </p>
                ))}
                {busy ? <p className="avt-msg avt-msg--assistant avt-msg--live">{live || "…"}</p> : null}
              </div>
              <form className="avt-chat__form" onSubmit={submit}>
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={copy.placeholder}
                  maxLength={600}
                  aria-label={copy.placeholder}
                  autoFocus
                />
                <button type="submit" disabled={busy || !input.trim()} aria-label={copy.send}>
                  ↑
                </button>
              </form>
            </section>
          ) : null}

          {listening ? (
            <span className="avt-ear" data-awaiting={awaiting ? "1" : undefined}>
              {copy.listening}
            </span>
          ) : null}

        </div>
      ) : null}

      {phase === "dock" && !hidden ? (
        <div className="avt-follow" ref={followRef} data-3d={ready3d ? "1" : undefined}>
          {bubble && !chat ? (
            <p className="avt-bubble" aria-live="polite" key={bubble.id}>
              <Typed text={bubble.text} />
            </p>
          ) : null}
          <button
            type="button"
            className="avt-me"
            onClick={() => {
              sfx.tick();
              if (sleepingRef.current) {
                sleepingRef.current = false;
                void say(copy.wake, "wave", 3500);
                return;
              }
              worldRef.current?.play("jump", 700);
              setChat((c) => !c);
            }}
            aria-label={copy.open}
            aria-expanded={chat}
          >
            {ready3d ? null : <AvatarFigure mood={mood} talking={talking} />}
          </button>
        </div>
      ) : null}
    </div>
  );
}
