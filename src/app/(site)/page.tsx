import BuildHero from "@/components/p2p/BuildHero";
import { About, BuildLog, Contact, Life, Process, WallSection, Work } from "@/components/p2p/Sections";
import Marquee from "@/components/p2p/Marquee";
import { copyOf } from "@/components/p2p/copy";
import { portraitOf } from "@/lib/content";
import { getSiteData } from "@/lib/content";
import { getLocale, tx } from "@/lib/i18n";

/**
 * Bosh sahifa — "Prompt → Product" (redizayn).
 *
 *   Hero   — prompt yoziladi, sahifa o'zini quradi (imzo lahzasi)
 *   01     — Ishlar: IELTS.mock case + ish uslubi (prompt → deploy)
 *   02     — Men haqimda: bitta bayonot + faktlar
 *   03     — Build log: tajriba terminal log'i sifatida
 *   04     — Stikerlar devori (mehmonlar kitobi)
 *   05     — Aloqa
 *
 * Kontent CMS'dan (admin panel), dizayn matnlari `p2p/copy.ts`da.
 */
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ profile, projects, skills, experience, education, achievements }, locale] = await Promise.all([
    getSiteData(),
    getLocale(),
  ]);
  const copy = copyOf(locale);

  const names = (profile.fullName || "Muhammad Xoliqulov").trim().split(/\s+/);
  const study = education.find((e) => e.current);

  return (
    <div className="p2p">
      <BuildHero
        copy={copy}
        locale={locale}
        firstName={names[0]}
        lastName={names.slice(1).join(" ")}
        location={tx(locale, profile.location)}
        study={study ? `${tx(locale, study.status || "Talaba")} · ${study.institution}` : undefined}
        portrait={portraitOf(profile)}
        portraitAlt={profile.fullName || "Portrait"}
        initials={profile.avatarInitials || "MX"}
      />
      <Marquee words={copy.process.map(([name]) => name)} />
      <Work projects={projects} copy={copy} locale={locale} />
      <Process copy={copy} />
      <About
        profile={profile}
        education={education}
        experience={experience}
        skills={skills}
        copy={copy}
        locale={locale}
      />
      <Life locale={locale} />
      <BuildLog
        projects={projects}
        experience={experience}
        education={education}
        achievements={achievements}
        copy={copy}
        locale={locale}
      />
      <WallSection copy={copy} locale={locale} />
      <Contact profile={profile} copy={copy} locale={locale} />
    </div>
  );
}
