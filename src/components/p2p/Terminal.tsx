"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { SKINS, applySkin, currentSkin, type Skin } from "./skins";
import * as sfx from "./sfx";
import { BUG_GOAL, STICKERS, STICKER_IDS, collect, isComplete, readPlay } from "./game";

/**
 * Terminal — yashirin "pasxa tuxumi". `/` yoki ` tugmasi (yoki hero'dagi
 * "terminal" tugmasi) bilan ochiladi, Esc bilan yopiladi.
 *
 * Saytni buyruqlar bilan boshqarish mumkin: bo'limlarga o'tish, skin/tema/ovozni
 * almashtirish, kontaktlar… Dasturchi mehmon uchun kichik sovg'a.
 */
type Data = {
  name: string;
  title: string;
  location: string;
  email: string;
  socials: { label: string; href: string }[];
  project: { id: number; title: string; demo: string | null } | null;
  skills: string[];
};

type Line = { kind: "in" | "out" | "err" | "ok"; text: string };

const FILES = ["about.md", "work/", "contact.txt", "stack.json", "colophon.md", ".sticker"];
const COMMANDS = [
  "help", "whoami", "about", "work", "open", "contact", "stack", "skin", "theme",
  "sound", "build", "ls", "cat", "date", "echo", "clear", "exit", "sudo", "bugs", "stickers",
];

export default function Terminal({ data }: { data: Data }) {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>(() => [
    { kind: "ok", text: `${data.name.toLowerCase().replace(/\s+/g, "")}@portfolio — v2 · prompt → product` },
    { kind: "out", text: "Type `help` to see what I can do. Esc to close." },
  ]);
  const [value, setValue] = useState("");
  const history = useRef<string[]>([]);
  const hIndex = useRef(-1);
  const input = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();


  // Ochish / yopish
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
      if (!open && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "/" || e.key === "`")) {
        e.preventDefault();
        setOpen(true);
      } else if (open && e.key === "Escape") {
        setOpen(false);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("p2p:terminal", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("p2p:terminal", onOpen);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    sfx.hover();
    const t = window.setTimeout(() => input.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    body.current?.scrollTo({ top: body.current.scrollHeight });
  }, [lines]);

  const goto = (id: string) => {
    if (pathname !== "/") {
      router.push(`/#${id}`);
      return;
    }
    const ev = new CustomEvent("p2p:goto", { detail: id, cancelable: true });
    if (window.dispatchEvent(ev)) document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const run = (raw: string): Line[] => {
    const [cmd = "", ...args] = raw.trim().split(/\s+/);
    const arg = args.join(" ");
    const out = (text: string): Line => ({ kind: "out", text });
    const ok = (text: string): Line => ({ kind: "ok", text });

    switch (cmd.toLowerCase()) {
      case "":
        return [];
      case "help":
        return [
          out("navigate   about · work · contact · open <n> · build"),
          out("look       whoami · stack · ls · cat <file> · date"),
          out("remix      skin [ember|paper|terminal|brutal|noir]"),
          out("settings   theme [dark|light] · sound [on|off]"),
          out("play       bugs · stickers  (psst: ls -a)"),
          out("misc       echo <text> · clear · exit · sudo …"),
        ];
      case "whoami":
        return [ok(data.name), out(`${data.title} · ${data.location}`)];
      case "about":
        goto("about");
        return [out("→ scrolling to #about")];
      case "work":
      case "projects":
        goto("work");
        return data.project
          ? [out(`1  ${data.project.title}${data.project.demo ? `  ↗ ${data.project.demo}` : ""}`), out("→ `open 1` for the case study")]
          : [out("→ scrolling to #work")];
      case "open":
        if (data.project && (arg === "1" || arg.toLowerCase() === data.project.title.toLowerCase())) {
          setOpen(false);
          router.push(`/projects/${data.project.id}`);
          return [ok(`opening /projects/${data.project.id} …`)];
        }
        return [{ kind: "err", text: "usage: open 1" }];
      case "contact":
        goto("contact");
        return [
          ...(data.email ? [ok(data.email)] : []),
          ...data.socials.map((s) => out(`${s.label.padEnd(10)} ${s.href}`)),
        ];
      case "stack":
        return [out(JSON.stringify(data.skills.slice(0, 12)))];
      case "skin": {
        if (!arg) return [out(`current: ${currentSkin()}`), out(`available: ${SKINS.join(" · ")}`)];
        const s = arg.toLowerCase() as Skin;
        if (!SKINS.includes(s)) return [{ kind: "err", text: `unknown skin: ${arg}` }];
        applySkin(s);
        sfx.chime();
        return [ok(`✓ skin → ${s}`)];
      }
      case "theme": {
        const cur = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
        const want = arg === "light" || arg === "dark" ? arg : cur === "light" ? "dark" : "light";
        if (want !== cur) document.querySelector<HTMLButtonElement>(".theme-switch__btn")?.click();
        return [ok(`✓ theme → ${want}`)];
      }
      case "sound": {
        const on = arg ? arg === "on" : !sfx.soundOn();
        sfx.setSound(on);
        return [ok(`✓ sound ${on ? "on — welcome to the studio" : "off"}`)];
      }
      case "build":
      case "colophon":
        setOpen(false);
        router.push("/colophon");
        return [ok("opening /colophon …")];
      case "ls":
        return [out((arg.includes("a") ? FILES : FILES.filter((f) => !f.startsWith("."))).join("   "))];
      case "bugs": {
        const st = readPlay();
        return [out(`🐞 ${st.bugs} / ${BUG_GOAL} bugs fixed${st.bugs >= BUG_GOAL ? " — debugger ✓" : ""}`)];
      }
      case "stickers": {
        const st = readPlay();
        return [
          out(STICKER_IDS.map((id) => (st.found.includes(id) ? STICKERS[id].glyph : "□")).join("  ")),
          ok(`${st.found.length}/${STICKER_IDS.length} found${isComplete(st) ? " → /topildi" : ""}`),
        ];
      }
      case "cat": {
        if (arg === "about.md") return [out(`# ${data.name}`), out(`${data.title}, ${data.location}.`)];
        if (arg === "contact.txt") return [out(data.email || "—"), ...data.socials.map((s) => out(s.href))];
        if (arg === "stack.json") return [out(JSON.stringify(data.skills, null, 0))];
        if (arg === "colophon.md") return [out("Next.js 16 · React 19 · GSAP · Lenis · WebGL · Web Audio"), out("→ `build` for the full story")];
        if (arg === ".sticker") {
          const first = collect("terminal");
          if (first) sfx.collectSound();
          return [
            out("  .-------."),
            out("  |   ⌘   |   terminal sticker"),
            out("  '-------'"),
            first ? ok("✓ sticker collected — `stickers` to see your collection") : out("already in your collection"),
          ];
        }
        if (arg === "work/" || arg === "work") return [{ kind: "err", text: "cat: work/: is a directory — try `work`" }];
        return [{ kind: "err", text: `cat: ${arg || "?"}: no such file` }];
      }
      case "date":
        return [out(new Date().toString())];
      case "echo":
        return [out(arg)];
      case "clear":
        setLines([]);
        return [];
      case "exit":
      case "q":
        setOpen(false);
        return [];
      case "sudo":
        if (/hire/i.test(arg)) {
          window.setTimeout(() => {
            setOpen(false);
            goto("contact");
          }, 1400);
          sfx.chime();
          return [out("[sudo] password for visitor: ********"), ok("✓ access granted. Great choice."), out("→ opening contact …")];
        }
        return [{ kind: "err", text: "visitor is not in the sudoers file. Try `sudo hire muhammad` 🙂" }];
      case "rm":
        return [{ kind: "err", text: "not today." }];
      default:
        return [{ kind: "err", text: `command not found: ${cmd} — type \`help\`` }];
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = value;
    setValue("");
    if (raw.trim()) history.current.unshift(raw);
    hIndex.current = -1;
    const res = run(raw);
    if (raw.trim().toLowerCase() === "clear") return;
    setLines((l) => [...l, { kind: "in", text: raw }, ...res]);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const h = history.current;
      hIndex.current = Math.max(-1, Math.min(h.length - 1, hIndex.current + (e.key === "ArrowUp" ? 1 : -1)));
      setValue(hIndex.current >= 0 ? h[hIndex.current] : "");
    } else if (e.key === "Tab") {
      e.preventDefault();
      const [head, ...rest] = value.split(" ");
      if (rest.length === 0) {
        const hit = COMMANDS.find((c) => c.startsWith(head.toLowerCase()));
        if (hit) setValue(`${hit} `);
      } else if (head === "skin" || head === "cat") {
        const pool = head === "skin" ? SKINS : FILES;
        const hit = pool.find((c) => c.startsWith(rest.join(" ")));
        if (hit) setValue(`${head} ${hit}`);
      }
    } else if (e.key.length === 1) {
      sfx.tick();
    }
  };

  return (
    <div className="term" data-open={open || undefined} aria-hidden={!open} inert={!open}>
      <div className="term__scrim" onClick={() => setOpen(false)} />
      <div className="term__win" role="dialog" aria-modal="true" aria-label="Terminal">
        <div className="term__bar">
          <span className="bh__dots" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <span>visitor@portfolio: ~</span>
          <button type="button" className="term__x" onClick={() => setOpen(false)} aria-label="Close">
            esc
          </button>
        </div>
        <div className="term__body" ref={body} onClick={() => input.current?.focus()}>
          {lines.map((l, i) => (
            <p key={i} className={`term__l term__l--${l.kind}`}>
              {l.kind === "in" ? <span className="term__ps">❯ </span> : null}
              {l.text}
            </p>
          ))}
          <form onSubmit={submit} className="term__form">
            <span className="term__ps" aria-hidden>
              ❯
            </span>
            <input
              ref={input}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={onKeyDown}
              aria-label="Command"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
            />
          </form>
        </div>
      </div>
    </div>
  );
}
