import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Plane,
  CalendarDays,
  Wallet,
  Users,
  FileCheck,
  Bell,
} from "lucide-react";
import { useLanguage } from "../lib/language";
import { useAuth } from "./auth";
import { rpc, money, roles, type Row } from "./api";
import { useQuery } from "./useQuery";
import { Heading, Loading, ErrorBox, Badge, Empty } from "./UI";
import { ReceiveMoneyButton } from "./ReceiveMoney";
export default function Dashboard() {
  const { t } = useLanguage(),
    { profile } = useAuth();
  const q = useQuery(async () => {
    await rpc("reconcile_notifications");
    return rpc("agency_dashboard");
  }, profile?.id);
  if (q.loading) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error} retry={q.reload} />;
  const d = q.data;
  const customer = profile?.role === "customer";
  const metrics = [
    ["Bookings", d.bookings, Plane],
    ["Today’s bookings", d.today_bookings, CalendarDays],
    ["Remaining Balance (بقایا)", money(d.outstanding), Wallet],
    ["Upcoming departures", d.departures, Plane],
    ["Pending documents", d.pending_documents, FileCheck],
    ["Unread notifications", d.unread, Bell],
    ...(!customer
      ? [
          ["Customers", d.customers, Users],
          ["New inquiries", d.inquiries, CalendarDays],
        ]
      : []),
  ];
  return (
    <>
      <Heading
        title={customer ? "Your travel dashboard" : "Agency overview"}
        description={t("Welcome back") + ", " + profile?.full_name}
      >
        <ReceiveMoneyButton onDone={q.reload} />
        <button className="p-button" onClick={q.reload}>
          {t("Refresh")}
        </button>
        {(roles.operations.includes(profile?.role) || customer) && (
          <Link className="p-button primary" to="/portal/bookings/new">
            {customer ? t("New booking") : t("New Ticket")}
            <ArrowUpRight size={17} />
          </Link>
        )}
      </Heading>
      {!customer && (
        <div className="p-quick" aria-label={t("What do you want to do?")}>
          {roles.operations.includes(profile?.role) && (
            <Link className="p-quick-tile" to="/portal/bookings/new">
              <Plane size={26} />
              <strong>{t("New Ticket")}</strong>
              <small>{t("Enter a ticket like the register")}</small>
            </Link>
          )}
          {roles.finance.includes(profile?.role) && (
            <Link className="p-quick-tile" to="/portal/statement">
              <Wallet size={26} />
              <strong>{t("Customer Khata (کھاتہ)")}</strong>
              <small>{t("See what each customer owes")}</small>
            </Link>
          )}
          <Link className="p-quick-tile" to="/portal/customers">
            <Users size={26} />
            <strong>{t("Customers")}</strong>
            <small>{t("Add, find, receive money, delete")}</small>
          </Link>
          <Link className="p-quick-tile" to="/portal/bookings">
            <FileCheck size={26} />
            <strong>{t("All Tickets")}</strong>
            <small>{t("Search, open or delete a ticket")}</small>
          </Link>
        </div>
      )}
      <div className="p-welcome">
        <div>
          <span className="p-eyebrow">
            {t("A LITTLE CARE. A BETTER JOURNEY.")}
          </span>
          <h2>
            {t(
              customer
                ? "Your next chapter starts here."
                : "Every journey, taken care of.",
            )}
          </h2>
          <p>
            {t(
              customer
                ? "Follow your booking, prepare your documents and keep track of every payment."
                : "Keep upcoming travel, customer documents and payments moving together.",
            )}
          </p>
        </div>
        <img src="/assets/hero-800.webp" alt="" />
      </div>
      <div className="p-metrics">
        {metrics.map(([label, value, Icon]) => {
          const I = Icon as typeof Plane;
          return (
            <div className="p-metric" key={String(label)}>
              <I size={20} />
              <span>{t(String(label))}</span>
              <strong>
                <bdi>{String(value)}</bdi>
              </strong>
            </div>
          );
        })}
      </div>
      {d.finance && (
        <>
          <h2 className="p-section-title">{t("This month · cash basis")}</h2>
          <div className="p-metrics">
            {[
              ["Today’s sales", d.today_sales],
              ["Today’s expenses (آج کا خرچ)", d.expenses_today],
              ["Still to pay others (باقی دینا)", d.payables_remaining],
              ["Payments received", d.finance.payments],
              ["Refunds", d.finance.refunds],
              ["Supplier costs", d.finance.supplier_cost],
              ["Daily expenses (روزانہ خرچ)", d.finance.agency_expense],
              ["Paid to others (ادا کیا)", d.finance.party_paid],
              ["Net profit", d.finance.net_profit],
            ].map(([l, v]) => (
              <div className="p-metric" key={l}>
                <span>{t(l as string)}</span>
                <strong>
                  <bdi>{money(v as number)}</bdi>
                </strong>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="p-two-col">
        <section className="p-card p-pad">
          <div className="p-section-heading">
            <h2>{t("Recent bookings")}</h2>
            <Link to="/portal/bookings">{t("View all")}</Link>
          </div>
          {!d.recent.rows.length ? (
            <Empty />
          ) : (
            d.recent.rows.map((b: Row) => (
              <Link
                className="p-recent"
                key={b.id}
                to={"/portal/bookings/" + b.id}
              >
                <div>
                  <strong>{b.destination}</strong>
                  <small>
                    {b.number} · {b.customer_name}
                  </small>
                </div>
                <Badge value={b.status} />
                <ArrowUpRight size={17} />
              </Link>
            ))
          )}
        </section>
        <section className="p-card p-pad p-attention">
          <Plane size={28} />
          <h2>{t("Ticket / Travel Documents Need Preparation")}</h2>
          <p>
            {t(
              "Upcoming departures are highlighted from seven days before travel. Printed and issued tickets stop appearing as unresolved alerts.",
            )}
          </p>
          <Link className="p-button primary" to="/portal/departures">
            {t("Review upcoming departures")}
            <ArrowUpRight size={17} />
          </Link>
          <p className="p-muted">
            {t(
              "Alerts refresh when the portal opens or returns to focus. Background scheduling requires the optional database job and an active project.",
            )}
          </p>
        </section>
      </div>
    </>
  );
}
