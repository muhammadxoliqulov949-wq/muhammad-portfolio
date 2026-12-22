import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import ContactForm from "@/components/ContactForm";
import CopyButton from "@/components/ui/CopyButton";
import {
  featuresOf,
  galleryOf,
  safeHref,
  socialsOf,
  techOf,
  type Achievement,
  type EducationItem,
  type ExperienceItem,
  type Profile,
  type Project,
  type Skill,
} from "@/lib/content";
import { t, tx, txEach, type Locale } from "@/lib/i18n-core";
import type { Copy } from "./copy";
import { latestCommit } from "@/lib/github";
import { approvedStickers } from "@/lib/stickers";
import Wall from "./Wall";
import ProjectOrbit from "./ProjectOrbit";
import PhotoSphere from "./PhotoSphere";

/* ------------------------------------------------------------------ *
 * 01 — Ishlar
 * ------------------------------------------------------------------ */

/** Bazada yo'q, lekin asosiy loyiha — kod ichida turadi (admin'dan qo'shilsa, takrorlanmaydi). */
const MOTION_STUDIO = {
  title: "AI Motion Studio",
  live: "https://ai-motion-studio-fd7p.vercel.app/",
  tech: ["Next.js", "React", "Tailwind CSS", "Framer Motion", "Three.js", "Replicate API", "Supabase"],
  desc: {
    uz: "Matnli prompt va rasmlardan bir necha soniyada kinematografik animatsiya va video-effektlar yaratuvchi AI platforma. Murakkab dasturlarsiz — prompt yozasiz, harakat tayyor.",
    en: "An AI platform that turns text prompts and still images into cinematic animations and motion effects in seconds — no After Effects or Blender needed.",
    ru: "AI-платформа, которая за секунды превращает текстовые промпты и картинки в кинематографичные анимации и видеоэффекты — без сложных программ.",
  },
  status: { uz: "Asosiy loyiha", en: "Flagship project", ru: "Главный проект" },
};

type Card = {
  key: string;
  title: string;
  desc: string;
  image: string | null;
  tech: string[];
  status: string;
  year: string;
  live: string | null;
  code: string | null;
  detail: string | null;
  main?: boolean;
};

export function Work({ projects, copy, locale }: { projects: Project[]; copy: Copy; locale: Locale }) {
  const cards: Card[] = projects.map((p) => ({
    key: String(p.id),
    title: p.title,
    desc: tx(locale, p.description),
    image: p.image?.trim() || galleryOf(p.gallery)[0] || null,
    tech: techOf(p.tech),
    status: p.status ? tx(locale, p.status) : "",
    year: p.year ? String(p.year) : "",
    live: safeHref(p.link),
    code: safeHref(p.github),
    detail: `/projects/${p.id}`,
  }));
  // Asosiy loyiha markazda; bazada bo'lsa — o'sha yozuv, bo'lmasa kod ichidagisi
  const mainIdx = cards.findIndex((c) => /motion\s*studio/i.test(c.title));
  const db = mainIdx >= 0 ? cards.splice(mainIdx, 1)[0]! : null;
  const main: Card = {
    key: "motion-studio",
    title: MOTION_STUDIO.title,
    desc: MOTION_STUDIO.desc[locale] ?? MOTION_STUDIO.desc.uz,
    image: null,
    tech: MOTION_STUDIO.tech,
    status: MOTION_STUDIO.status[locale] ?? MOTION_STUDIO.status.uz,
    year: "2026",
    live: db?.live ?? MOTION_STUDIO.live,
    code: db?.code ?? null,
    detail: db?.detail ?? null,
    main: true,
  };

  return (
    <section id="work" className="sx">
      <div className="u-container">
        <header className="sx__head">
          <span className="sx__index">{copy.workIndex}</span>
          <h2 className="sx__title" data-reveal>
            {copy.workTitle}
          </h2>
        </header>

        <ProjectOrbit
          core={<MotionCore card={main} copy={copy} />}
          items={cards.map((c, i) => (
            <ProjectCard key={c.key} card={c} index={i + 1} copy={copy} />
          ))}
        />
      </div>
    </section>
  );
}

/** Markazdagi asosiy loyiha: ikki skrinshot bir-birining ustida suzadi. */
function MotionCore({ card: c, copy }: { card: Card; copy: Copy }) {
  return (
    <article className="mc">
      <div className="mc__shots" aria-hidden="true">
        <span className="mc__glow" />
        <Image src="/media/motion-editor.webp" alt="" width={1600} height={713} className="mc__shot mc__shot--back" sizes="(min-width: 64rem) 30vw, 80vw" />
        <Image src="/media/motion-hero.webp" alt="" width={1600} height={721} className="mc__shot mc__shot--front" sizes="(min-width: 64rem) 34vw, 90vw" />
        <span className="mc__prompt">
          <b>prompt</b> → motion<em>▍</em>
        </span>
      </div>
      <div className="mc__body">
        <span className="pj__status mc__status">
          <i aria-hidden />
          {c.status}
        </span>
        <h3 className="mc__title">
          {c.detail ? <Link href={c.detail}>{c.title}</Link> : c.title}
        </h3>
        <p className="mc__desc">{c.desc}</p>
        <ul className="pj__tech">
          {c.tech.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <div className="pj__links">
          {c.live ? (
            <a href={c.live} target="_blank" rel="noreferrer" className="btn-p2p btn-p2p--solid" data-magnetic>
              {copy.live} <span aria-hidden>↗</span>
            </a>
          ) : null}
          {c.detail ? (
            <Link href={c.detail} className="btn-p2p">
              {copy.caseStudy} <span aria-hidden>→</span>
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function ProjectCard({ card: c, index, copy }: { card: Card; index: number; copy: Copy }) {
  return (
    <article className="pj__card" data-main={c.main ? "1" : undefined} data-reveal style={{ ["--i" as string]: index }}>
      <div className="pj__cover" data-cursor="view">
        {c.image ? (
          <Image
            src={c.image}
            alt={c.title}
            fill
            sizes="(min-width: 64rem) 40vw, 92vw"
            className="pj__img"
            // Tashqi hosting (i.ibb.co) sekin — optimizator vaqti tugab, rasm buzilmasin
            unoptimized={/^https?:\/\//.test(c.image)}
          />
        ) : c.main ? (
          <div className="pj__motion" aria-hidden>
            <i />
            <i />
            <i />
            <span className="pj__prompt">
              <b>prompt</b> → motion<em>▍</em>
            </span>
          </div>
        ) : (
          <div className="pj__poster" aria-hidden style={{ ["--h" as string]: (index * 67) % 360 }}>
            <span>{c.title.slice(0, 2)}</span>
          </div>
        )}
        {c.status ? (
          <span className="pj__status">
            <i aria-hidden />
            {c.status}
          </span>
        ) : null}
      </div>
      <div className="pj__body">
        <h3 className="pj__title">
          {c.detail ? <Link href={c.detail}>{c.title}</Link> : c.title}
          {c.year ? <small>{c.year}</small> : null}
        </h3>
        <p className="pj__desc">{c.desc}</p>
        {c.tech.length > 0 ? (
          <ul className="pj__tech">
            {c.tech.slice(0, 6).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        ) : null}
        <div className="pj__links">
          {c.live ? (
            <a href={c.live} target="_blank" rel="noreferrer" className="btn-p2p btn-p2p--solid" data-magnetic>
              {copy.live} <span aria-hidden>↗</span>
            </a>
          ) : null}
          {c.detail ? (
            <Link href={c.detail} className="btn-p2p">
              {copy.caseStudy} <span aria-hidden>→</span>
            </Link>
          ) : null}
          {c.code ? (
            <a href={c.code} target="_blank" rel="noreferrer" className="btn-p2p btn-p2p--ghost">
              {copy.code} <span aria-hidden>↗</span>
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}

// Eski bitta katta "case" ko'rinishi — kerak bo'lsa qaytarish uchun qoldirildi.
export function Case({ project, copy, locale }: { project: Project; copy: Copy; locale: Locale }) {
  const demo = safeHref(project.link);
  const code = safeHref(project.github);
  const tech = techOf(project.tech);
  const features = txEach(locale, featuresOf(project.features));
  const shots = [project.image, ...galleryOf(project.gallery)].filter((s): s is string => !!s && !!s.trim());

  return (
    <article className="case">
      <div className="case__media" data-cursor="view">
        {shots.slice(0, 3).map((src, i) => (
          <div key={src} className={`case__shot case__shot--${i}`} data-parallax={[0.08, 0.22, 0.34][i]} data-clip>
            <Image
              src={src}
              alt={`${project.title} — ${i + 1}`}
              fill
              sizes="(min-width: 64rem) 46vw, 92vw"
              className="case__img"
            />
          </div>
        ))}
      </div>

      <div className="case__info">
        {project.status ? (
          <p className="case__status" data-reveal>
            <i aria-hidden />
            {tx(locale, project.status)}
          </p>
        ) : null}
        <h3 className="case__title" data-reveal>
          <Link href={`/projects/${project.id}`} data-float={project.image || undefined}>
            {project.title}
          </Link>
        </h3>
        <p className="case__desc" data-reveal>
          {tx(locale, project.description)}
        </p>

        <dl className="case__meta" data-reveal>
          {project.role ? (
            <div>
              <dt>{copy.role}</dt>
              <dd>{tx(locale, project.role)}</dd>
            </div>
          ) : null}
          {tech.length > 0 ? (
            <div>
              <dt>{copy.stack}</dt>
              <dd>{tech.join(" · ")}</dd>
            </div>
          ) : null}
        </dl>

        {features.length > 0 ? (
          <div className="case__features" data-reveal>
            <p className="case__label">{copy.features}</p>
            <ul>
              {features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="case__links" data-reveal>
          {demo ? (
            <a href={demo} target="_blank" rel="noreferrer" className="btn-p2p btn-p2p--solid" data-magnetic>
              {copy.live} <span aria-hidden>↗</span>
            </a>
          ) : null}
          <Link href={`/projects/${project.id}`} className="btn-p2p">
            {copy.caseStudy} <span aria-hidden>→</span>
          </Link>
          {code ? (
            <a href={code} target="_blank" rel="noreferrer" className="btn-p2p btn-p2p--ghost">
              {copy.code} <span aria-hidden>↗</span>
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ *
 * Hayotimdan lavhalar — polaroid fotolar (public/media/life)
 * ------------------------------------------------------------------ */

const LIFE: { src: string; cap: Record<Locale, string>; tall?: boolean }[] = [
  { src: "portrait", cap: { uz: "Kechki shahar", en: "City nights", ru: "Вечерний город" }, tall: true },
  { src: "graduation", cap: { uz: "Bitiruv kuni", en: "Graduation day", ru: "Выпускной" } },
  { src: "medal", cap: { uz: "3-o'rin medali", en: "Bronze medal", ru: "Бронзовая медаль" } },
  { src: "trophy", cap: { uz: "Kubok bizniki", en: "The cup is ours", ru: "Кубок наш" } },
  { src: "suit", cap: { uz: "Rasmiy kun", en: "Formal day", ru: "Официальный день" }, tall: true },
  { src: "flowers", cap: { uz: "Yaxshi kayfiyat", en: "Good mood", ru: "Хорошее настроение" } },
  { src: "stage", cap: { uz: "Sahnada", en: "On stage", ru: "На сцене" } },
  { src: "office", cap: { uz: "Ish joyida", en: "At work", ru: "На работе" } },
  { src: "profile", cap: { uz: "O'ylar", en: "Thinking", ru: "В мыслях" } },
  { src: "training", cap: { uz: "Mashg'ulot", en: "Training day", ru: "Учения" } },
  { src: "field", cap: { uz: "Dala mashg'uloti", en: "Field drill", ru: "Полевые учения" } },
  { src: "pout", cap: { uz: "Bugun kayfiyat yo'q", en: "Not in the mood today", ru: "Сегодня без настроения" } },
  { src: "selfie2", cap: { uz: "Shunchaki selfi", en: "Just a selfie", ru: "Просто селфи" } },
  { src: "chill", cap: { uz: "Dam olish payti", en: "Chill mode", ru: "Режим отдыха" } },
  { src: "selfie", cap: { uz: "Kunduzgi selfi", en: "Daytime selfie", ru: "Дневное селфи" } },
  { src: "cup-duo", cap: { uz: "G'alaba kechasi", en: "Victory night", ru: "Вечер победы" }, tall: true },
  { src: "classroom", cap: { uz: "Bitiruv suratga olish", en: "Graduation shoot", ru: "Выпускная фотосессия" }, tall: true },
  { src: "throne", cap: { uz: "Qirollik kayfiyati", en: "Royal mood", ru: "Королевское настроение" }, tall: true },
  { src: "throne-hall", cap: { uz: "Oltin zal", en: "The golden hall", ru: "Золотой зал" }, tall: true },
];

const SPHERE_HINT: Record<Locale, string> = {
  uz: "Sharni aylantiring — sichqonchani suratlar ustiga olib boring",
  en: "Spin the globe — hover the photos to zoom in",
  ru: "Вращайте шар — наведите на фото, чтобы приблизить",
};

const LIFE_TITLE: Record<Locale, [string, string]> = {
  uz: ["Kod ortidagi odam", "Hayotimdan lavhalar"],
  en: ["The person behind the code", "Moments from my life"],
  ru: ["Человек за кодом", "Моменты из жизни"],
};

export function Life({ locale }: { locale: Locale }) {
  const [kicker, title] = LIFE_TITLE[locale] ?? LIFE_TITLE.uz;
  return (
    <section id="life" className="sx sx--life">
      <div className="u-container">
        <header className="sx__head">
          <span className="sx__index">{kicker}</span>
          <h2 className="sx__title" data-reveal>
            {title}
          </h2>
        </header>
      </div>
      <PhotoSphere
        hint={SPHERE_HINT[locale] ?? SPHERE_HINT.uz}
        photos={LIFE.map((p) => ({ src: `/media/life/${p.src}.webp`, cap: p.cap[locale] ?? p.cap.uz }))}
      />
    </section>
  );
}

/* ------------------------------------------------------------------ *
 * Ish uslubi — pin qilingan gorizontal scroll (desktop), mobil'da ustun
 * ------------------------------------------------------------------ */

export function Process({ copy }: { copy: Copy }) {
  return (
    <section className="hz" data-hscroll data-tone="ember" aria-label={copy.processTitle}>
      <div className="hz__pin">
        <div className="u-container hz__head">
          <span className="sx__index">{copy.processTitle}</span>
          <Link href="/colophon" className="hz__hint">
            {copy.colophon}
          </Link>
        </div>
        <ol className="hz__track">
          {copy.process.map(([name, text], i) => (
            <li key={name} className={`hz__panel hz__panel--${i}`}>
              <span className="hz__n">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="hz__name">{name}</h3>
              <p className="hz__text">{text}</p>
            </li>
          ))}
        </ol>
        <div className="hz__bar" aria-hidden>
          <i />
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ *
 * 02 — Men haqimda
 * ------------------------------------------------------------------ */

export function About({
  profile: p,
  education,
  experience,
  skills,
  copy,
  locale,
}: {
  profile: Profile;
  education: EducationItem[];
  experience: ExperienceItem[];
  skills: Skill[];
  copy: Copy;
  locale: Locale;
}) {
  const bio = tx(locale, p.bio) || copy.lead;
  const study = education.find((e) => e.current) ?? education[0];
  const work = experience.slice(0, 3).map((e) => `${tx(locale, e.role)} — ${tx(locale, e.company)}`);
  const stack = skills.slice(0, 16).map((s) => s.name);

  const facts: Array<[string, string]> = [
    [copy.facts.place, tx(locale, p.location)],
    [copy.facts.study, study ? [tx(locale, study.status), study.institution].filter(Boolean).join(" · ") : ""],
    [copy.facts.english, p.englishLevel ?? ""],
  ];

  return (
    <section id="about" className="sx sx--about">
      <div className="u-container">
        <header className="sx__head">
          <span className="sx__index">{copy.aboutIndex}</span>
        </header>

        <p className="about__statement" data-words>
          {bio.split(/\s+/).map((w, i) => (
            <span key={i} className="w">
              {w}{" "}
            </span>
          ))}
        </p>

        <div className="about__grid">
          <dl className="about__facts">
            {facts
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} data-reveal>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            {work.length > 0 ? (
              <div data-reveal>
                <dt>{copy.facts.work}</dt>
                <dd>
                  {work.map((w) => (
                    <span key={w} className="about__line">
                      {w}
                    </span>
                  ))}
                </dd>
              </div>
            ) : null}
          </dl>

          {stack.length > 0 ? (
            <div className="about__stack" data-reveal>
              <p className="case__label">{copy.stackLabel}</p>
              <p className="about__tokens">
                {stack.map((s) => (
                  <span key={s}>{s}</span>
                ))}
              </p>
            </div>
          ) : null}

          <Suspense fallback={null}>
            <PulseLine github={p.github} locale={locale} label={copy.pulse} />
          </Suspense>
        </div>
      </div>
    </section>
  );
}

/** GitHub'dagi oxirgi commit — sahifani kutdirmaydi (Suspense ichida oqib keladi). */
async function PulseLine({ github, locale, label }: { github?: string | null; locale: Locale; label: string }) {
  const pulse = await latestCommit(github, locale);
  if (!pulse) return null;
  return (
    <a className="pulse" href={pulse.url} target="_blank" rel="noreferrer">
      <span className="pulse__label">
        <i aria-hidden />
        {label}
      </span>
      <span className="pulse__msg">{pulse.message}</span>
      <span className="pulse__meta">
        {pulse.repo} · {pulse.ago}
      </span>
    </a>
  );
}

/* ------------------------------------------------------------------ *
 * 03 — Build log: tajriba terminal log'i ko'rinishida, scroll bilan "yoziladi"
 * ------------------------------------------------------------------ */

type LogLine = { year: number; tag: string; text: string; live?: boolean };

const yearOf = (s?: string | null): number | null => {
  const m = (s ?? "").match(/(19|20)\d{2}/);
  return m ? Number(m[0]) : null;
};

export function BuildLog({
  projects,
  experience,
  education,
  achievements,
  copy,
  locale,
}: {
  projects: Project[];
  experience: ExperienceItem[];
  education: EducationItem[];
  achievements: Achievement[];
  copy: Copy;
  locale: Locale;
}) {
  const lines: LogLine[] = [];
  for (const e of education) {
    const y = yearOf(e.period);
    if (y) lines.push({ year: y, tag: "learn", text: [e.institution, tx(locale, e.field || e.credential)].filter(Boolean).join(" — "), live: e.current });
  }
  for (const e of experience) {
    const y = yearOf(e.period);
    if (y) lines.push({ year: y, tag: "work", text: `${tx(locale, e.role)} @ ${tx(locale, e.company)}`, live: e.current });
  }
  for (const a of achievements) {
    const y = yearOf(a.year);
    if (y) lines.push({ year: y, tag: "win", text: [tx(locale, a.title), a.issuer].filter(Boolean).join(" · ") });
  }
  for (const p of projects) {
    const y = yearOf(p.year) ?? yearOf(p.createdAt ? String(p.createdAt) : null);
    if (y) lines.push({ year: y, tag: "ship", text: p.title, live: Boolean(p.status) });
  }
  lines.sort((a, b) => a.year - b.year);
  const now = projects.find((p) => p.status);

  if (lines.length === 0) return null;

  return (
    <section id="log" className="sx sx--log">
      <div className="u-container">
        <header className="sx__head">
          <span className="sx__index">{copy.logIndex}</span>
        </header>
        <h2 className="log__title" data-compile>
          {copy.logTitle}
        </h2>
        <div className="log" data-log role="log" aria-label={copy.logIndex}>
          <div className="log__bar" aria-hidden>
            <i />
            <i />
            <i />
            <span>~/muhammad — build.log</span>
          </div>
          <ol className="log__body">
            {lines.map((l, i) => (
              <li key={i} className="log__line" data-tag={l.tag}>
                <span className="log__year">[{l.year}]</span>
                <span className="log__ok" aria-hidden>
                  {l.live ? "●" : "✓"}
                </span>
                <span className="log__tag">{l.tag}</span>
                <span className="log__text">{l.text}</span>
              </li>
            ))}
            <li className="log__line log__line--now" data-tag="now">
              <span className="log__year">[{copy.logNow}]</span>
              <span className="log__ok" aria-hidden>
                ●
              </span>
              <span className="log__tag">build</span>
              <span className="log__text">
                {now ? `${now.title} — ${copy.logBuilding}` : copy.logOpen}
                <i className="log__caret" aria-hidden />
              </span>
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ *
 * 04 — Stikerlar devori
 * ------------------------------------------------------------------ */

export function WallSection({ copy, locale }: { copy: Copy; locale: Locale }) {
  return (
    <section id="wall" className="sx sx--wall">
      <div className="u-container">
        <header className="sx__head">
          <span className="sx__index">{copy.wallIndex}</span>
        </header>
        <h2 className="wall__title" data-compile>
          {copy.wallTitle}
        </h2>
        <p className="wall__lead" data-reveal>
          {copy.wallLead}
        </p>
        <Suspense fallback={<Wall initial={[]} ready locale={locale} />}>
          <WallData locale={locale} />
        </Suspense>
      </div>
    </section>
  );
}

async function WallData({ locale }: { locale: Locale }) {
  const list = await approvedStickers();
  return <Wall initial={list ?? []} ready={list !== null} locale={locale} />;
}

/* ------------------------------------------------------------------ *
 * 05 — Aloqa
 * ------------------------------------------------------------------ */

/** Har harf alohida span — kursorga javob beradigan og'irlik uchun (Motion). */
function chars(text: string) {
  return Array.from(text).map((c, i) => (
    <span key={i} className="vw">
      {c}
    </span>
  ));
}

export function Contact({ profile: p, copy, locale }: { profile: Profile; copy: Copy; locale: Locale }) {
  const socials = socialsOf(p, locale).filter((s) => s.key !== "email");

  return (
    <section id="contact" className="sx sx--contact">
      <div className="u-container">
        <header className="sx__head">
          <span className="sx__index">{copy.contactIndex}</span>
        </header>

        <h2 className="ct__title" data-reveal data-weight="800">
          <span className="sr-only">{`${copy.contactTitleA} ${copy.contactTitleB}`}</span>
          <span aria-hidden>{chars(copy.contactTitleA)}</span>
          <span className="ct__accent" aria-hidden>
            {chars(copy.contactTitleB)}
          </span>
        </h2>

        <div className="ct__grid">
          <div className="ct__left">
            <p className="ct__lead" data-reveal>
              {copy.contactLead}
            </p>
            {p.email ? (
              <div className="ct__mail" data-reveal>
                <a href={`mailto:${p.email}`} data-cursor="mail">
                  {p.email}
                  <span aria-hidden>↗</span>
                </a>
                <CopyButton value={p.email} label={copy.copyEmail} />
              </div>
            ) : null}
            <ul className="ct__socials" data-reveal>
              {socials.map((s) => (
                <li key={s.key}>
                  <a href={s.href} target="_blank" rel="noreferrer">
                    <span>{s.label}</span>
                    <span aria-hidden>↗</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="ct__form" data-reveal>
            <p className="case__label">{copy.formTitle}</p>
            <Suspense fallback={null}>
              <ContactForm locale={locale} successNote={t(locale, "contact.success")} />
            </Suspense>
          </div>
        </div>
      </div>
    </section>
  );
}
