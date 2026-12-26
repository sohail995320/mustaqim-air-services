import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useLanguage, LanguageSwitch } from "../lib/language";
import { Brand, WhatsAppLink } from "../components/Shared";
import { useQuery } from "./useQuery";
import { configured, rpc, money } from "./api";
import { PackageCard } from "./PublicContent";
import { Heading, Loading, Empty, ErrorBox, Pagination } from "./UI";
export default function PackagesPage() {
  const { id } = useParams();
  const { t, language } = useLanguage();
  const [search, setSearch] = useState(""),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(1);
  const q = useQuery(
    () =>
      configured
        ? rpc("public_catalog", {
            p_id: id || null,
            p_search: query,
            p_page: page,
          })
        : Promise.resolve({ packages: [], total: 0 }),
    [id, query, page],
  );
  const pkg = id ? q.data?.packages?.[0] : null;
  useEffect(() => {
    document.title =
      (pkg
        ? language === "ur" && pkg.name_ur
          ? pkg.name_ur
          : pkg.name
        : t("Tour Packages")) + " | Mustaqim Air Services";
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.append(canonical);
    }
    canonical.setAttribute(
      "href",
      "https://mustaqim-air-services.web.app/packages" + (id ? "/" + id : ""),
    );
  }, [pkg, id, language, t]);
  return (
    <div className="portal p-public">
      <header>
        <Brand />
        <nav>
          <a href="/">{t("Home")}</a>
          <a href="/portal">{t("My travel portal")}</a>
          <LanguageSwitch />
        </nav>
      </header>
      <main className="p-public-main">
        <Heading
          title={
            pkg
              ? language === "ur" && pkg.name_ur
                ? pkg.name_ur
                : pkg.name
              : "Find your next journey"
          }
          description="Agency-managed travel requests. Availability is confirmed by our team."
        />
        <ErrorBox error={q.error} retry={q.reload} />
        {q.loading ? (
          <Loading />
        ) : id ? (
          pkg ? (
            <article className="p-package-detail">
              {pkg.image && (
                <img
                  className="p-package-hero"
                  src={pkg.image}
                  alt={pkg.name}
                />
              )}
              <div className="p-two-col">
                <section>
                  <p className="p-eyebrow">{pkg.destination}</p>
                  <h2>{t("The journey")}</h2>
                  <p className="p-preserve-lines">
                    {language === "ur" && pkg.description_ur
                      ? pkg.description_ur
                      : pkg.description}
                  </p>
                  <p>
                    {pkg.start_date} → {pkg.end_date} ·{" "}
                    {Math.round(
                      (new Date(pkg.end_date).getTime() -
                        new Date(pkg.start_date).getTime()) /
                        86400000,
                    ) + 1}{" "}
                    {t("days")}
                  </p>
                  {[
                    ["Included", pkg.included],
                    ["Excluded", pkg.excluded],
                    ["Itinerary", pkg.itinerary],
                  ]
                    .filter((x) => x[1])
                    .map(([label, value]) => (
                      <section key={label}>
                        <h3>{t(label)}</h3>
                        <p className="p-preserve-lines">{value}</p>
                      </section>
                    ))}
                </section>
                <aside className="p-card p-pad">
                  <p>{t("Price per traveler")}</p>
                  <h2>
                    <bdi>{money(pkg.price)}</bdi>
                  </h2>
                  <p>
                    {pkg.available_seats} {t("seats available")}
                  </p>
                  {pkg.available_seats > 0 ? (
                    <Link
                      className="p-button primary"
                      to={"/portal/bookings/new?package=" + pkg.id}
                    >
                      {t("Book now")} →
                    </Link>
                  ) : (
                    <p>{t("Fully booked")}</p>
                  )}
                  <p>
                    {t(
                      "Your request is reviewed by our team before confirmation.",
                    )}
                  </p>
                  <WhatsAppLink>{t("Ask about this package")}</WhatsAppLink>
                </aside>
              </div>
              {pkg.gallery?.length > 0 && (
                <div className="travel-gallery">
                  {pkg.gallery.map((image: string, i: number) => (
                    <img
                      key={i}
                      src={image}
                      alt={pkg.name + " " + (i + 1)}
                      loading="lazy"
                    />
                  ))}
                </div>
              )}
            </article>
          ) : (
            <Empty>Package not available.</Empty>
          )
        ) : (
          <>
            <form
              className="p-search p-catalog-search"
              onSubmit={(e) => {
                e.preventDefault();
                setQuery(search);
                setPage(1);
              }}
            >
              <input
                aria-label={t("Search packages")}
                placeholder={t("Search destinations or packages")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button>{t("Search")}</button>
            </form>
            {q.data?.packages.length ? (
              <div className="travel-package-grid">
                {q.data.packages.map((p: any) => (
                  <PackageCard key={p.id} pkg={p} />
                ))}
              </div>
            ) : (
              <div className="p-empty">
                <h2>{t("Let’s plan your next trip.")}</h2>
                <p>
                  {t(
                    "Contact the agency for current package availability or request a custom journey.",
                  )}
                </p>
                <WhatsAppLink>{t("Contact the agency")}</WhatsAppLink>
              </div>
            )}
            <Pagination
              page={page}
              total={q.data?.total || 0}
              size={12}
              onPage={setPage}
            />
          </>
        )}
      </main>
      <footer className="p-portal-footer">
        © Mustaqim Air Services{" "}
        <a href="/privacy.html">{t("Privacy Policy")}</a>
        <a href="/terms.html">{t("Terms & Conditions")}</a>
      </footer>
    </div>
  );
}
