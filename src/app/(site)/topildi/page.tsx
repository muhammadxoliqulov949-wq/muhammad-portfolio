import type { Metadata } from "next";
import Secret from "@/components/p2p/Secret";
import { getLocale } from "@/lib/i18n";

/**
 * /topildi — sirli sahifa. Qidiruv tizimlariga ko'rsatilmaydi va sitemap'da
 * yo'q: uni faqat yashirin stikerlarni yig'ganlar topadi.
 */
export const metadata: Metadata = {
  title: "Topildi",
  robots: { index: false, follow: false },
};

export default async function SecretPage() {
  const locale = await getLocale();
  return (
    <div className="p2p">
      <section className="sx sec-wrap">
        <div className="u-container">
          <Secret locale={locale} />
        </div>
      </section>
    </div>
  );
}
