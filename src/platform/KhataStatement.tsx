import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Download, Printer } from "lucide-react";
import { useLanguage } from "../lib/language";
import { useAuth } from "./auth";
import { rpc, money, datePK, supabase, type Row } from "./api";
import { useQuery } from "./useQuery";
import { Heading, Loading, ErrorBox, Empty, Pagination, EntityPicker } from "./UI";
import { ReceiveMoneyButton } from "./ReceiveMoney";

const columns = [
  "row_date",
  "pnr",
  "sector",
  "passenger",
  "flight_date",
  "khata_price",
  "khata_discount",
  "running_balance",
];
const urduHead: Record<string, string> = {
  row_date: "تاریخ اجراء",
  pnr: "پی این آر",
  sector: "سیکٹر",
  passenger: "مسافر / اندراج",
  flight_date: "تاریخ پرواز",
  khata_price: "قیمت",
  khata_discount: "رعایت",
  running_balance: "ٹوٹل",
};
const englishHead: Record<string, string> = {
  row_date: "Issue Date",
  pnr: "PNR",
  sector: "Sector",
  passenger: "Passenger / Entry",
  flight_date: "Flight Date",
  khata_price: "Price",
  khata_discount: "Discount",
  running_balance: "Tot (Balance)",
};
const entryLabel: Record<string, string> = {
  payment: "Received (وصول)",
  payment_reversal: "Payment reversed",
  cancellation_credit: "Cancellation credit",
  refund: "Refund paid",
};

/** Turns a ledger row into one line of the handwritten-style register. */
function register(r: Row) {
  const invoice = r.kind === "invoice";
  const signed = invoice
    ? Number(r.price)
    : Number(r.debit || 0) - Number(r.credit || 0);
  return {
    row_date: r.row_date,
    pnr: r.pnr || "",
    sector: [r.origin, r.destination].filter(Boolean).join("-"),
    passenger: invoice
      ? r.passenger
      : (entryLabel[r.kind] || r.kind) + (r.reference ? " · " + r.reference : ""),
    flight_date: invoice ? r.flight_date : "",
    khata_price: signed,
    khata_discount: invoice ? Number(r.discount || 0) : null,
    running_balance: Number(r.running_balance),
    receipt: !invoice && Number(r.credit) > 0,
  };
}

export default function KhataStatement() {
  const { t } = useLanguage(),
    { profile } = useAuth();
  const [params] = useSearchParams();
  const [page, setPage] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [filters, setFilters] = useState<Row>({
    from: "2000-01-01",
    to: datePK(),
    customer_id: params.get("customer") || "",
  });
  const own = useQuery(async () => {
    if (profile?.role !== "customer" || !supabase) return null;
    const { data, error } = await supabase
      .from("customers")
      .select("id,full_name")
      .eq("user_id", profile.id)
      .single();
    if (error) throw error;
    return data;
  }, profile?.id);
  const customerId = profile?.role === "customer" ? own.data?.id : filters.customer_id;
  const fetchPage = (p: number, size = 100) =>
    customerId
      ? rpc("khata_statement", {
          customer_id: customerId,
          filters: { from: filters.from, to: filters.to },
          page: p,
          page_size: size,
        })
      : Promise.resolve({ rows: [], total: 0 });
  const q = useQuery(() => fetchPage(page), [filters.from, filters.to, page, customerId]);
  const setFilter = (k: string, v: string) => {
    setPage(1);
    setFilters((o) => ({ ...o, [k]: v }));
  };
  const exportData = async (format: string) => {
    setBusy(true);
    setError("");
    try {
      const first: Row = await fetchPage(1, 500);
      if (first.total > 10000)
        throw new Error("Narrow the date range to 10,000 records or fewer.");
      const rows = [...first.rows];
      for (let p = 2; p <= Math.ceil(first.total / 500); p++)
        rows.push(...(await fetchPage(p, 500)).rows);
      const ex = await import("./exports");
      const heading = "Customer Khata Statement";
      const totals = `Opening: ${money(first.opening || 0)} | Total price: ${money(first.total_price || 0)} | Discount: ${money(first.total_discount || 0)} | Received: ${money(first.total_received || 0)} | Closing balance (remaining): ${money(first.closing || 0)}`;
      const info = {
        customer: first.customer?.full_name,
        contact: first.customer?.phone || first.customer?.email,
        from: filters.from,
        to: filters.to,
      };
      const out = rows.map(register);
      if (format === "pdf")
        await ex.reportPDF(heading, columns, out, info, totals, true, englishHead);
      else await ex.reportXLSX(heading, columns, out, info, totals, true, englishHead);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const d = q.data;
  return (
    <>
      <Heading
        title="Customer Khata (کھاتہ)"
        description="Every ticket and every payment received, with the running balance after each line."
      >
        <ReceiveMoneyButton customerId={customerId} onDone={q.reload} />
        <button className="p-button" disabled={!d?.total} onClick={() => window.print()}>
          <Printer size={16} />
          {t("Print")}
        </button>
        <button className="p-button" disabled={busy || q.loading || !d?.total} onClick={() => exportData("pdf")}>
          <Download size={16} />
          {t("PDF")}
        </button>
        <button className="p-button" disabled={busy || q.loading || !d?.total} onClick={() => exportData("xlsx")}>
          <Download size={16} />
          {t("Excel")}
        </button>
      </Heading>
      <div className="p-card p-pad">
        <div className="p-filters">
          {profile?.role !== "customer" && (
            <label>
              {t("Customer")}
              <EntityPicker
                resource="customers"
                value={filters.customer_id}
                onChange={(v) => setFilter("customer_id", v)}
              />
            </label>
          )}
          <label>
            {t("From")}
            <input type="date" value={filters.from} max={filters.to} onChange={(e) => setFilter("from", e.target.value)} />
          </label>
          <label>
            {t("To")}
            <input type="date" value={filters.to} max={datePK()} onChange={(e) => setFilter("to", e.target.value)} />
          </label>
        </div>
      </div>
      <ErrorBox error={error || q.error} retry={q.reload} />
      {d && customerId && (
        <div className="p-callout">
          {d.customer && (
            <p>
              <strong>{d.customer.full_name}</strong> · {d.customer.phone || d.customer.email}
            </p>
          )}
          <p>
            {t("Opening balance")}: {money(d.opening || 0)} · {t("Price")}: {money(d.total_price || 0)} ·{" "}
            {t("Discount")}: {money(d.total_discount || 0)} · {t("Received (وصول)")}: {money(d.total_received || 0)}
          </p>
          <p>
            <strong>
              {Number(d.closing) < 0
                ? t("Agency owes this customer (ہمارے ذمے)")
                : t("Remaining Balance (بقایا)")}
              : {money(Math.abs(Number(d.closing || 0)))}
            </strong>
          </p>
        </div>
      )}
      <div className="p-card p-khata">
        {q.loading ? (
          <Loading />
        ) : d?.rows.length ? (
          <div className="p-table-wrap">
            <table>
              <thead>
                <tr>
                  {columns.map((c, i) => (
                    <th key={c}>
                      {i + 1}. {englishHead[c]}
                      <br />
                      <small>{urduHead[c]}</small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.rows.map((raw: Row, i: number) => {
                  const r = register(raw);
                  return (
                    <tr key={i} className={r.receipt ? "recv" : r.khata_price < 0 ? "recv" : ""}>
                      <td><bdi>{r.row_date}</bdi></td>
                      <td>{r.pnr || "—"}</td>
                      <td>{r.sector || "—"}</td>
                      <td>{t(r.passenger.split(" · ")[0]) + (r.passenger.includes(" · ") ? " · " + r.passenger.split(" · ").slice(1).join(" · ") : "")}</td>
                      <td><bdi>{r.flight_date || "—"}</bdi></td>
                      <td>
                        <bdi>{r.khata_price < 0 ? "− " + money(-r.khata_price) : money(r.khata_price)}</bdi>
                      </td>
                      <td>
                        <bdi>{r.khata_discount == null ? "—" : money(r.khata_discount)}</bdi>
                      </td>
                      <td>
                        <strong><bdi>{money(r.running_balance)}</bdi></strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>{customerId ? "No records match these dates." : "Select a customer to view their Khata."}</Empty>
        )}
        {d && <Pagination page={page} total={d.total} size={100} onPage={setPage} />}
      </div>
    </>
  );
}
