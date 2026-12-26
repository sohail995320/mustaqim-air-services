import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ArrowUpRight, Plane } from "lucide-react";
import { configured, rpc, money, type Row } from "./api";
import { business } from "../data/business";
import { useLanguage } from "../lib/language";
const Content = createContext<Row | null>(null);
export function PublicContentProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<Row | null>(null);
  useEffect(() => {
    if (!configured) return;
    let live = true;
    rpc("public_catalog")
      .then((v) => {
        if (live) setContent(v);
      })
      .catch(() => {
        /* Existing public contact content remains usable when the backend is unavailable. */
      });
    return () => {
      live = false;
    };
  }, []);
  return <Content.Provider value={content}>{children}</Content.Provider>;
}
export const usePublicContent = () => useContext(Content);
export function usePublicBusiness() {
  const content = usePublicContent();
  const s = content?.settings;
  return {
    ...business,
    ...(s?.contact ? { contact: s.contact } : {}),
    ...(s?.phone
      ? { phone: s.phone, telephone: s.phone.replace(/[^+0-9]/g, "") }
      : {}),
    ...(s?.whatsapp ? { whatsapp: s.whatsapp.replace(/\D/g, "") } : {}),
    ...(s?.address ? { location: s.address } : {}),
  };
}
export function PackageCard({ pkg }: { pkg: Row }) {
  const { t, language } = useLanguage();
  return (
    <article className="travel-package">
      <a href={"/packages/" + pkg.id}>
        {pkg.image && (
          <img
            src={pkg.image}
            width="800"
            height="520"
            loading="lazy"
            alt={language === "ur" && pkg.name_ur ? pkg.name_ur : pkg.name}
          />
        )}
        <div className="travel-package-body">
          <span>{pkg.destination}</span>
          <h3>{language === "ur" && pkg.name_ur ? pkg.name_ur : pkg.name}</h3>
          <p>
            {pkg.start_date} → {pkg.end_date}
          </p>
          <p>
            {Math.round(
              (new Date(pkg.end_date).getTime() -
                new Date(pkg.start_date).getTime()) /
                86400000,
            ) + 1}{" "}
            {t("days")} · {pkg.available_seats} {t("seats available")}
          </p>
          <footer>
            <strong>
              <bdi>{money(pkg.price)}</bdi>
              <small>{t("per traveler")}</small>
            </strong>
            <ArrowUpRight size={22} />
          </footer>
        </div>
      </a>
    </article>
  );
}
export function ConnectedTravel() {
  const { t, language } = useLanguage(),
    content = usePublicContent();
  return (
    <>
      <section id="packages" className="section connected-travel">
        <div className="container">
          <div className="section-top">
            <div className="section-title">
              <p className="eyebrow">{t("DISCOVER YOUR NEXT JOURNEY")}</p>
              <h2>{t("Travel together. Make memories.")}</h2>
              <p className="section-description">
                {t(
                  "Explore agency-managed departures, then keep every detail in your personal travel account.",
                )}
              </p>
            </div>
            <a className="button button-primary" href="/packages">
              {t("Explore packages")}
              <ArrowUpRight size={18} />
            </a>
          </div>
          {content?.settings?.headline && (
            <p className="connected-note">
              {language === "ur" && content.settings.headline_ur
                ? content.settings.headline_ur
                : content.settings.headline}
            </p>
          )}
          {content?.packages?.length > 0 && (
            <div className="travel-package-grid">
              {content?.packages.slice(0, 3).map((p: Row) => (
                <PackageCard key={p.id} pkg={p} />
              ))}
            </div>
          )}
          <div className="travel-portal-card">
            <span className="travel-portal-icon">
              <Plane size={34} />
            </span>
            <div>
              <h3>{t("Your travel account, ready when you are.")}</h3>
              <p>
                {t(
                  "Follow bookings, upload private documents, and download your payment receipts.",
                )}
              </p>
            </div>
            <a href="/portal" className="button button-primary">
              {t("My travel portal")}
              <ArrowUpRight size={18} />
            </a>
          </div>
        </div>
      </section>
      {content?.gallery?.length > 0 && (
        <section id="gallery" className="section">
          <div className="container">
            <div className="section-title">
              <p className="eyebrow">{t("MOMENTS FROM OUR JOURNEYS")}</p>
              <h2>{t("Gallery")}</h2>
            </div>
            <div className="travel-gallery">
              {content?.gallery.map((g: Row, i: number) => (
                <figure key={i}>
                  <img
                    src={g.image}
                    width="800"
                    height="600"
                    loading="lazy"
                    alt={language === "ur" && g.title_ur ? g.title_ur : g.title}
                  />
                  <figcaption>
                    {language === "ur" && g.title_ur ? g.title_ur : g.title}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
