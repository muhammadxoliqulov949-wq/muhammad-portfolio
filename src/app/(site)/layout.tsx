import "./p2p.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import MobileDock from "@/components/p2p/MobileDock";
import Motion from "@/components/p2p/Motion";
import Terminal from "@/components/p2p/Terminal";
import Transition from "@/components/p2p/Transition";
import Play, { Collectible } from "@/components/p2p/Play";
import Avatar from "@/components/p2p/Avatar";
import { SKIN_BOOT } from "@/components/p2p/skins";
import { getSiteData, portraitOf, safeHref, sectionsOf, socialsOf } from "@/lib/content";
import { getLocale, tx } from "@/lib/i18n";

export const dynamic = "force-dynamic";

/**
 * Sayt (public) qobig'i: header + footer bir marta, barcha ochiq
 * sahifalar uchun. `getSiteData()` React cache'i orqali layout va sahifa
 * bitta so'rov to'plamini bo'lishadi.
 */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [data, locale] = await Promise.all([getSiteData(), getLocale()]);
  const links = sectionsOf(data, locale).map(({ id, label }) => ({ id, label }));
  const { profile, projects, skills } = data;
  const first = projects[0];
  const terminal = {
    name: profile.fullName || "Portfolio",
    title: tx(locale, profile.title),
    location: tx(locale, profile.location),
    email: profile.email || "",
    socials: socialsOf(profile, locale)
      .filter((s) => s.key !== "email")
      .map(({ label, href }) => ({ label, href })),
    project: first ? { id: first.id, title: first.title, demo: safeHref(first.link) } : null,
    skills: skills.map((s) => s.name),
  };

  return (
    <>
      {/* Skin (prompt bilan tanlangan uslub) bo'yashdan oldin tiklanadi */}
      <script dangerouslySetInnerHTML={{ __html: SKIN_BOOT }} />
      <Header
        name={data.profile.fullName || "Portfolio"}
        initials={data.profile.avatarInitials}
        links={links}
        locale={locale}
        portrait={portraitOf(data.profile)}
      />
      <main id="main" className="relative z-10 flex-1">
        {children}
      </main>
      <Footer profile={data.profile} links={links} locale={locale} />
      {/* Yashirin stiker — sahifaning eng pastida */}
      <div className="stk-foot" aria-hidden={false}>
        <Collectible id="footer" locale={locale} />
      </div>
      {/* Telefon: pastki navigatsiya paneli (eski MobileCTA o'rnida) */}
      <MobileDock locale={locale} />
      <Motion />
      <Terminal data={terminal} />
      <Transition />
      <Play locale={locale} />
      <Avatar locale={locale} />
    </>
  );
}
