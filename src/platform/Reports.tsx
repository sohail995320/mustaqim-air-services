import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Download } from "lucide-react";
import { useLanguage } from "../lib/language";
import { useAuth } from "./auth";
import {
  rpc,
  list,
  supabase,
  datePK,
  money,
  bookingStatuses,
  title,
  type Row,
} from "./api";
import { useQuery } from "./useQuery";
import {
  Heading,
  Loading,
  ErrorBox,
  Empty,
  Pagination,
  Cell,
  EntityPicker,
} from "./UI";
export default function Reports({
  statement = false,
}: {
  statement?: boolean;
}) {
  const { t } = useLanguage(),
    { profile } = useAuth();
  const [params] = useSearchParams();
  const [mode, setMode] = useState(statement ? "statement" : "financial"),
    [page, setPage] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const today = datePK();
  const [filters, setFilters] = useState<Row>({
    from: statement ? "2000-01-01" : today.slice(0, 7) + "-01",
    to: today,
    customer_id: params.get("customer") || "",
    status: "",
    kind: "",
    service_id: "",
    package_id: "",
  });
  const own = useQuery(async () => {
    if (profile?.role !== "customer") return null;
    const { data, error } = await supabase!
      .from("customers")
      .select("id,full_name")
      .eq("user_id", profile.id)
      .single();
    if (error) throw error;
    return data;
  }, profile?.id);
  const customerId =
    profile?.role === "customer" ? own.data?.id : filters.customer_id;
  const fetchPage = (p: number) =>
    mode === "statement"
      ? customerId
        ? rpc("account_statement", {
            customer_id: customerId,
            filters,
            page: p,
          })
        : Promise.resolve({ rows: [], total: 0 })
      : mode === "financial"
        ? rpc("finance_report", { filters, page: p })
        : list(
            "bookings",
            { ...filters, outstanding: mode === "outstanding" ? "true" : "" },
            p,
            100,
          );
  const q = useQuery(() => fetchPage(page), [mode, filters, page, customerId]);
  const columns =
    mode === "statement"
      ? [
          "posted_on",
          "booking_number",
          "kind",
          "reference",
          "debit",
          "credit",
          "running_balance",
        ]
      : mode === "financial"
        ? [
            "posted_on",
            "kind",
            "booking_number",
            "customer_name",
            "reference",
            "amount",
          ]
        : [
            "number",
            "customer_name",
            "service_name",
            "destination",
            "departure_at",
            "status",
            "total",
            "paid",
            "refunded",
            "balance",
          ];
  const update = (k: string, v: string) => {
    setFilters((f) => ({ ...f, [k]: v }));
    setPage(1);
  };
  const range = (kind: string) => {
    const d = new Date(today + "T00:00:00Z");
    let from = today,
      to = today;
    if (kind === "Yesterday") {
      d.setUTCDate(d.getUTCDate() - 1);
      from = to = d.toISOString().slice(0, 10);
    }
    if (kind === "This week") {
      d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
      from = d.toISOString().slice(0, 10);
    }
    if (kind === "This month") from = today.slice(0, 7) + "-01";
    setFilters((f) => ({ ...f, from, to }));
    setPage(1);
  };
  const exportData = async (format: string) => {
    setBusy(true);
    setError("");
    try {
      const first: Row = await fetchPage(1);
      if (first.total > 10000)
        throw new Error("Narrow the date range to 10,000 records or fewer.");
      const rows = [...first.rows];
      for (let p = 2; p <= Math.ceil(first.total / 100); p++)
        rows.push(...(await fetchPage(p)).rows);
      const ex = await import("./exports");
      const heading =
        mode === "statement"
          ? "Customer Account Statement"
          : title(mode) + " Report";
      const totals =
        mode === "statement"
          ? `Opening: ${money(first.opening || 0)} | Closing: ${money(first.closing || 0)}`
          : mode === "financial"
            ? `Cash received: ${money(first.payments)} | Refunds: ${money(first.refunds)} | Supplier costs: ${money(first.supplier_cost)} | Daily expenses: ${money(first.agency_expense)} | Paid to others: ${money(first.party_paid)} | Net cash profit: ${money(first.net_profit)}`
            : "";
      const exportFilters = {
        ...filters,
        customer_id: customerId || "",
        ...(mode === "statement" && first.customer
          ? {
              customer: first.customer.full_name,
              contact: first.customer.phone || first.customer.email,
            }
          : {}),
      };
      if (format === "pdf")
        await ex.reportPDF(heading, columns, rows, exportFilters, totals);
      else await ex.reportXLSX(heading, columns, rows, exportFilters, totals);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Heading
        title={statement ? "Account Statement" : "Reports"}
        description="Financial reports use cash received less actual refunds, supplier costs and agency expenses."
      >
        <button
          className="p-button"
          disabled={busy || q.loading || !q.data?.total}
          onClick={() => exportData("pdf")}
        >
          <Download size={16} />
          {t("PDF")}
        </button>
        <button
          className="p-button"
          disabled={busy || q.loading || !q.data?.total}
          onClick={() => exportData("xlsx")}
        >
          <Download size={16} />
          {t("Excel")}
        </button>
      </Heading>
      <div className="p-card p-pad">
        <div className="p-filters">
          {!statement && (
            <label>
              {t("Report")}
              <select
                value={mode}
                onChange={(e) => {
                  setMode(e.target.value);
                  setPage(1);
                }}
              >
                {["financial", "bookings", "outstanding"].map((v) => (
                  <option value={v} key={v}>
                    {t(title(v))}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            {t("From date")}
            <input
              type="date"
              value={filters.from}
              onChange={(e) => update("from", e.target.value)}
            />
          </label>
          <label>
            {t("To date")}
            <input
              type="date"
              value={filters.to}
              onChange={(e) => update("to", e.target.value)}
            />
          </label>
          {["Today", "Yesterday", "This week", "This month"].map((v) => (
            <button key={v} onClick={() => range(v)}>
              {t(v)}
            </button>
          ))}
        </div>
        {profile?.role !== "customer" && (
          <details className="p-report-filters" open={statement}>
            <summary>{t("Customer, service and status filters")}</summary>
            <div className="p-form-grid">
              <div className="p-field">
                <label>{t("Customer")}</label>
                <EntityPicker
                  resource="customers"
                  value={filters.customer_id}
                  onChange={(v) => update("customer_id", v)}
                />
              </div>
              {!statement && (
                <>
                  <div className="p-field">
                    <label>{t("Service")}</label>
                    <EntityPicker
                      resource="services"
                      value={filters.service_id}
                      onChange={(v) => update("service_id", v)}
                    />
                  </div>
                  <div className="p-field">
                    <label>{t("Package")}</label>
                    <EntityPicker
                      resource="packages"
                      value={filters.package_id}
                      onChange={(v) => update("package_id", v)}
                    />
                  </div>
                  <div className="p-field">
                    <label>{t("Booking status")}</label>
                    <select
                      value={filters.status}
                      onChange={(e) => update("status", e.target.value)}
                    >
                      <option value="">{t("All statuses")}</option>
                      {bookingStatuses.map((s) => (
                        <option key={s} value={s}>
                          {t(title(s))}
                        </option>
                      ))}
                    </select>
                  </div>
                  {mode === "financial" && (
                    <div className="p-field">
                      <label>{t("Financial category")}</label>
                      <select
                        value={filters.kind}
                        onChange={(e) => update("kind", e.target.value)}
                      >
                        <option value="">{t("All categories")}</option>
                        {[
                          "payments",
                          "refunds",
                          "supplier_cost",
                          "agency_expense",
                          "party_paid",
                        ].map((s) => (
                          <option key={s} value={s}>
                            {t(title(s))}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}
            </div>
          </details>
        )}
      </div>
      <ErrorBox error={q.error || error || own.error} />
      {q.data && mode === "financial" && (
        <div className="p-metrics">
          {[
            ["Payments received", "payments"],
            ["Refunds", "refunds"],
            ["Supplier costs", "supplier_cost"],
            ["Daily expenses (روزانہ خرچ)", "agency_expense"],
            ["Paid to others (ادا کیا)", "party_paid"],
            ["Net profit", "net_profit"],
          ].map(([l, k]) => (
            <div className="p-metric" key={k}>
              <span>{t(l)}</span>
              <strong>{money(q.data![k])}</strong>
            </div>
          ))}
        </div>
      )}
      {mode === "statement" && q.data && (
        <div className="p-callout">
          {q.data.customer && (
            <p>
              <strong>{q.data.customer.full_name}</strong> ·{" "}
              {q.data.customer.phone || q.data.customer.email}
            </p>
          )}
          {t("Opening balance")}: {money(q.data.opening || 0)} ·{" "}
          {t("Closing balance")}: {money(q.data.closing || 0)}
        </div>
      )}
      <div className="p-card">
        {q.loading ? (
          <Loading />
        ) : q.data?.rows.length ? (
          <div className="p-table-wrap">
            <table>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c}>{t(title(c))}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {q.data.rows.map((r: Row, i: number) => (
                  <tr key={i}>
                    {columns.map((c) => (
                      <td key={c}>
                        <Cell name={c} value={r[c]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>
            {mode === "statement" && !customerId
              ? "Select a customer to view their statement."
              : "No records match these filters."}
          </Empty>
        )}
        {q.data && (
          <Pagination
            page={page}
            total={q.data.total}
            size={100}
            onPage={setPage}
          />
        )}
      </div>
    </>
  );
}
