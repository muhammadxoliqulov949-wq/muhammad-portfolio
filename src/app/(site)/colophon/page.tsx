import type { Metadata } from "next";
import Link from "next/link";
import type { Locale } from "@/lib/i18n-core";
import { getLocale } from "@/lib/i18n";
import { Collectible } from "@/components/p2p/Play";

/**
 * /colophon — "Bu sayt qanday qurilgan".
 *
 * Saytning o'zi case study: qaysi promptlar bilan boshlangan, nima buzilgan va
 * qanday tuzatilgan. Hammasi haqiqiy qurilish jarayonidan olingan — o'ylab
 * topilgan narsa yo'q. Matnni bemalol tahrirlang.
 */
export const dynamic = "force-dynamic";

type Step = { prompt: string; did: string };
type Bug = { what: string; fix: string };
type Copy = {
  meta: string;
  index: string;
  title: [string, string];
  lead: string;
  promptsLabel: string;
  steps: Step[];
  bugsLabel: string;
  bugs: Bug[];
  stackLabel: string;
  numbersLabel: string;
  numbers: [string, string][];
  back: string;
  terminal: string;
};

const STACK = [
  ["Next.js 16", "App Router, server components"],
  ["React 19", "UI"],
  ["GSAP + ScrollTrigger", "scroll animatsiyalari / animations"],
  ["Lenis", "smooth scroll"],
  ["WebGL", "shader — kutubxonasiz / no library"],
  ["Web Audio", "ovozlar / sounds — 0 files"],
  ["Drizzle + libSQL", "CMS + admin"],
  ["Tailwind 4", "tokens"],
] as const;

const COPY: Record<Locale, Copy> = {
  uz: {
    meta: "Bu portfolio qanday qurilgan: promptlar, xatolar va yechimlar.",
    index: "Kolofon",
    title: ["Bu sayt", "qanday qurilgan."],
    lead: "Men AI bilan g‘oyadan mahsulotgacha ishlayman. Bu sahifa — shuning isboti: sayt bir nechta prompt bilan AI agent (Claude Code) yordamida qayta qurildi. Quyida haqiqiy jarayon: nimani so‘raganman, nima buzilgan va qanday tuzatilgan.",
    promptsLabel: "Promptlar",
    steps: [
      { prompt: "Eski portfoliomni ko‘rgan odam “vau, buni qaysi creative developer qildi?” desin — lekin did bilan.", did: "“Prompt → Product” konsepti: sayt ko‘z oldingizda promptdan o‘zini quradi. Bitta urg‘u rangi, katta tipografiya, ortiqcha bezaksiz." },
      { prompt: "Bu ham zerikarli bo‘lib qolganku.", did: "Jonli qatlam qo‘shildi: sichqonchaga ergashadigan WebGL shader, scroll tezligiga javob beruvchi marquee, gorizontal “ish uslubi”, magnit tugmalar." },
      { prompt: "Hammasini did bilan qilsa bo‘ladimi?", did: "11 ta g‘oya bitta qoida bilan: bir lahzada bitta asosiy effekt. Skinlar, yashirin terminal, sahifa o‘tishlari, ovoz (standart o‘chiq) va shu sahifa." },
    ],
    bugsLabel: "Nima buzildi",
    bugs: [
      { what: "Turbopack Windows’da “junction point” yarata olmadi — dev server ishga tushmadi.", fix: "next dev --webpack" },
      { what: "“Can’t resolve ‘gsap’” — node_modules eskirgan edi.", fix: "npm install" },
      { what: "Aynan 1024px’da sahifa buzildi: ikki media query (min 64rem va max 64rem) ustma-ust tushdi.", fix: "max-width: 63.99rem" },
      { what: "Telefonda portret ismni ekrandan pastga surib yubordi.", fix: "tartib o‘zgartirildi: avval ism, keyin rasm" },
      { what: "Lint: “Cannot update ref during render” — shader komponentida.", fix: "qiymat useEffect ichiga ko‘chirildi" },
    ],
    stackLabel: "Texnologiyalar",
    numbersLabel: "Raqamlarda",
    numbers: [
      ["5", "skin — promptga yozing"],
      ["3", "til: uz · en · ru"],
      ["0", "effektlar uchun rasm yoki ovoz fayli"],
      ["1", "shader, ~25 qator GLSL"],
    ],
    back: "← Bosh sahifa",
    terminal: "Maslahat: istalgan sahifada / tugmasini bosing.",
  },
  en: {
    meta: "How this portfolio was built: prompts, bugs and fixes.",
    index: "Colophon",
    title: ["How this site", "was built."],
    lead: "I work from idea to product with AI. This page is the proof: the site was rebuilt from a handful of prompts with an AI agent (Claude Code). Below is the real process — what I asked for, what broke, and how it got fixed.",
    promptsLabel: "Prompts",
    steps: [
      { prompt: "Make people who see my old portfolio say “wow, which creative developer made this?” — but keep it tasteful.", did: "The “Prompt → Product” concept: the site builds itself from a prompt in front of you. One accent colour, big type, no clutter." },
      { prompt: "This one got boring too.", did: "A living layer: a WebGL shader that follows the cursor, a speed-reactive marquee, horizontal “how I work”, magnetic buttons." },
      { prompt: "Can we do all of it, tastefully?", did: "11 ideas under one rule: one main effect per moment. Skins, a hidden terminal, page transitions, sound (off by default) and this page." },
    ],
    bugsLabel: "What broke",
    bugs: [
      { what: "Turbopack couldn’t create a “junction point” on Windows — the dev server wouldn’t start.", fix: "next dev --webpack" },
      { what: "“Can’t resolve ‘gsap’” — node_modules was stale.", fix: "npm install" },
      { what: "The layout broke at exactly 1024px: two media queries (min 64rem and max 64rem) overlapped.", fix: "max-width: 63.99rem" },
      { what: "On phones the portrait pushed the name below the fold.", fix: "reordered: name first, then photo" },
      { what: "Lint: “Cannot update ref during render” in the shader component.", fix: "moved the value into useEffect" },
    ],
    stackLabel: "Stack",
    numbersLabel: "By the numbers",
    numbers: [
      ["5", "skins — type one into the prompt"],
      ["3", "languages: uz · en · ru"],
      ["0", "image or audio files for effects"],
      ["1", "shader, ~25 lines of GLSL"],
    ],
    back: "← Home",
    terminal: "Tip: press / on any page.",
  },
  ru: {
    meta: "Как сделан этот портфолио: промпты, баги и решения.",
    index: "Колофон",
    title: ["Как сделан", "этот сайт."],
    lead: "Я работаю с AI от идеи до продукта. Эта страница — доказательство: сайт пересобран несколькими промптами с помощью AI-агента (Claude Code). Ниже — реальный процесс: что я просил, что сломалось и как это исправили.",
    promptsLabel: "Промпты",
    steps: [
      { prompt: "Пусть каждый, кто увидит мой старый портфолио, скажет: «вау, какой креативный разработчик это сделал?» — но со вкусом.", did: "Концепт «Prompt → Product»: сайт собирает себя из промпта прямо на глазах. Один акцентный цвет, крупная типографика, ничего лишнего." },
      { prompt: "И это стало скучным.", did: "Живой слой: WebGL-шейдер за курсором, бегущая строка, реагирующая на скорость скролла, горизонтальный «как я работаю», магнитные кнопки." },
      { prompt: "Можно сделать всё — со вкусом?", did: "11 идей по одному правилу: в каждый момент — один главный эффект. Скины, скрытый терминал, переходы, звук (по умолчанию выкл.) и эта страница." },
    ],
    bugsLabel: "Что сломалось",
    bugs: [
      { what: "Turbopack не смог создать «junction point» в Windows — dev-сервер не запускался.", fix: "next dev --webpack" },
      { what: "«Can’t resolve ‘gsap’» — устаревшие node_modules.", fix: "npm install" },
      { what: "Ровно на 1024px вёрстка ломалась: два media query (min 64rem и max 64rem) пересекались.", fix: "max-width: 63.99rem" },
      { what: "На телефоне портрет выталкивал имя за пределы экрана.", fix: "порядок: сначала имя, потом фото" },
      { what: "Lint: «Cannot update ref during render» в компоненте шейдера.", fix: "значение перенесено в useEffect" },
    ],
    stackLabel: "Технологии",
    numbersLabel: "В цифрах",
    numbers: [
      ["5", "скинов — впишите в промпт"],
      ["3", "языка: uz · en · ru"],
      ["0", "файлов картинок или звука для эффектов"],
      ["1", "шейдер, ~25 строк GLSL"],
    ],
    back: "← Главная",
    terminal: "Подсказка: нажмите / на любой странице.",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const c = COPY[locale] ?? COPY.uz;
  return { title: c.title.join(" "), description: c.meta, alternates: { canonical: "/colophon" } };
}

export default async function ColophonPage() {
  const locale = await getLocale();
  const c = COPY[locale] ?? COPY.uz;

  return (
    <div className="p2p col">
      <section className="sx col__hero">
        <div className="u-container">
          <header className="sx__head">
            <span className="sx__index">{c.index}</span>
          </header>
          <h1 className="col__title" data-reveal>
            <span>{c.title[0]}</span>
            <span className="col__accent">{c.title[1]}</span>
          </h1>
          <p className="col__lead" data-reveal>
            {c.lead}
          </p>
        </div>
      </section>

      <section className="sx" data-tone="ember">
        <div className="u-container">
          <header className="sx__head">
            <span className="sx__index">01 / {c.promptsLabel}</span>
          </header>
          <ol className="col__steps">
            {c.steps.map((s, i) => (
              <li key={i} className="col__step" data-reveal>
                <span className="col__n">{String(i + 1).padStart(2, "0")}</span>
                <p className="col__prompt">
                  <span aria-hidden>› </span>
                  {s.prompt}
                </p>
                <p className="col__did">{s.did}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="sx">
        <div className="u-container">
          <header className="sx__head">
            <span className="sx__index">02 / {c.bugsLabel}</span>
          </header>
          <ul className="col__bugs">
            {c.bugs.map((b) => (
              <li key={b.fix} data-reveal>
                <p>{b.what}</p>
                <code>{b.fix}</code>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="sx">
        <div className="u-container col__grid">
          <div>
            <header className="sx__head">
              <span className="sx__index">03 / {c.stackLabel}</span>
            </header>
            <dl className="col__stack">
              {STACK.map(([k, v]) => (
                <div key={k} data-reveal>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <header className="sx__head">
              <span className="sx__index">04 / {c.numbersLabel}</span>
            </header>
            <ul className="col__nums">
              {c.numbers.map(([n, label]) => (
                <li key={label} data-reveal>
                  <strong>{n}</strong>
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="u-container col__foot">
          <Link href="/" className="btn-p2p btn-p2p--solid" data-magnetic>
            {c.back}
          </Link>
          <span className="col__tip">{c.terminal}</span>
          <Collectible id="colophon" locale={locale} className="stk--col" />
        </div>
      </section>
    </div>
  );
}
