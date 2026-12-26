import { useRef, useState } from "react";
import { useLanguage } from "../lib/language";
import { useAuth } from "./auth";
import { command, list, rpc, money, minor, datePK, roles, type Row } from "./api";
import { requestId as newRequestId } from "./request-id";
import { useQuery } from "./useQuery";
import { Heading, Loading, ErrorBox, Empty, Pagination, Dialog } from "./UI";
import { receiveMethods } from "./ReceiveMoney";

const categories = [
  "Food & Tea",
  "Transport",
  "Rent",
  "Electricity / Internet / Phone",
  "Salary",
  "Stationery & Printing",
  "Repair",
  "Other",
];

/** The agency's own daily spending. Not linked to any customer; it is deducted from net profit. */
export default function DailyExpenses() {
  const { t } = useLanguage();
  const { profile } = useAuth();
  const admin = roles.admin.includes(profile?.role);
  const [page, setPage] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(""),
    [cancelling, setCancelling] = useState<Row | null>(null);
  const [v, setV] = useState<Row>({
    category: categories[0],
    description: "",
    amount: "",
    paid_at: datePK(),
    method: "cash",
    reference: "",
  });
  const nonce = useRef(newRequestId());
  const summary = useQuery(() => rpc("daily_expense_summary"), "summary");
  const rows = useQuery(
    () => list("expenses", { kind: "agency_expense" }, page, 25),
    page,
  );
  const set = (k: string, val: string) => setV((o) => ({ ...o, [k]: val }));
  const reload = () => {
    summary.reload();
    rows.reload();
  };
  return (
    <>
      <Heading
        title="Daily Expenses (روزانہ خرچ)"
        description="The agency's own spending (food, tea, rent, bills). It is not linked to any customer and is deducted from profit."
      />
      {summary.loading ? (
        <Loading />
      ) : (
        summary.data && (
          <div className="p-metrics">
            {[
              ["Today", summary.data.today],
              ["Last 7 days", summary.data.week],
              ["This month", summary.data.month],
            ].map(([l, a]) => (
              <div className="p-metric" key={l as string}>
                <span>{t(l as string)}</span>
                <strong>
                  <bdi>{money(a as number)}</bdi>
                </strong>
              </div>
            ))}
          </div>
        )
      )}
      {summary.data && summary.data.categories?.length > 0 && (
        <div className="p-callout">
          <strong>{t("This month by type")}: </strong>
          {summary.data.categories.map((c: Row) => `${t(c.category)} ${money(c.total)}`).join(" · ")}
        </div>
      )}
      <div className="p-card p-pad">
        <h2>{t("Add an expense")}</h2>
        <form
          className="p-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setBusy(true);
            setError("");
            setSaved("");
            try {
              await command(
                "expense_create",
                {
                  kind: "agency_expense",
                  category: v.category,
                  description: v.description.trim(),
                  amount: minor(String(v.amount).trim()),
                  paid_at: v.paid_at,
                  method: v.method,
                  reference: v.reference.trim() || null,
                  booking_id: null,
                },
                nonce.current,
              );
              nonce.current = newRequestId();
              setSaved(t("Expense saved."));
              setV((o) => ({ ...o, description: "", amount: "", reference: "" }));
              reload();
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="p-form-grid">
            <div className="p-field wide">
              <label htmlFor="de-desc">{t("What was it for? (type the reason)")} *</label>
              <input
                id="de-desc"
                required
                minLength={2}
                maxLength={300}
                placeholder={t("Example: lunch for staff")}
                value={v.description}
                onChange={(e) => set("description", e.target.value)}
              />
            </div>
            <div className="p-field">
              <label htmlFor="de-amount">{t("Amount")} *</label>
              <input
                id="de-amount"
                required
                inputMode="decimal"
                placeholder="0.00"
                value={v.amount}
                onChange={(e) => set("amount", e.target.value)}
              />
            </div>
            <div className="p-field">
              <label htmlFor="de-date">{t("Date")}</label>
              <input
                id="de-date"
                type="date"
                max={datePK()}
                value={v.paid_at}
                onChange={(e) => set("paid_at", e.target.value)}
              />
            </div>
            <div className="p-field">
              <label htmlFor="de-cat">{t("Type")}</label>
              <select id="de-cat" value={v.category} onChange={(e) => set("category", e.target.value)}>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {t(c)}
                  </option>
                ))}
              </select>
            </div>
            <div className="p-field">
              <label htmlFor="de-method">{t("Paid by")}</label>
              <select id="de-method" value={v.method} onChange={(e) => set("method", e.target.value)}>
                {receiveMethods.map(([val, l]) => (
                  <option key={val} value={val}>
                    {t(l)}
                  </option>
                ))}
              </select>
            </div>
            {v.method !== "cash" && (
              <div className="p-field">
                <label htmlFor="de-ref">{t("Reference")} *</label>
                <input id="de-ref" required value={v.reference} onChange={(e) => set("reference", e.target.value)} />
              </div>
            )}
          </div>
          <ErrorBox error={error} />
          {saved && <div className="p-callout">{saved}</div>}
          <button className="p-button primary" disabled={busy}>
            {t(busy ? "Saving…" : "Save Expense")}
          </button>
        </form>
      </div>
      <div className="p-card">
        <ErrorBox error={rows.error} retry={rows.reload} />
        {rows.loading ? (
          <Loading />
        ) : rows.data?.rows.length ? (
          <div className="p-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t("Date")}</th>
                  <th>{t("Type")}</th>
                  <th>{t("Reason")}</th>
                  <th>{t("Amount")}</th>
                  <th>{t("Paid by")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.data.rows.map((r: Row) => (
                  <tr key={r.id} style={r.reversed_at ? { textDecoration: "line-through", opacity: 0.55 } : undefined}>
                    <td><bdi>{r.paid_at}</bdi></td>
                    <td>{t(r.category)}</td>
                    <td>{r.description}</td>
                    <td><bdi>{money(r.amount)}</bdi></td>
                    <td>{t(receiveMethods.find(([m]) => m === r.method)?.[1] || r.method)}</td>
                    <td>
                      {r.reversed_at ? (
                        t("Cancelled")
                      ) : admin ? (
                        <button className="p-danger" onClick={() => setCancelling(r)}>
                          {t("Cancel wrong entry")}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No expenses yet.</Empty>
        )}
        {rows.data && <Pagination page={page} total={rows.data.total} size={25} onPage={setPage} />}
      </div>
      {cancelling && (
        <CancelDialog
          row={cancelling}
          onClose={(changed) => {
            setCancelling(null);
            if (changed) reload();
          }}
        />
      )}
    </>
  );
}

function CancelDialog({ row, onClose }: { row: Row; onClose: (changed: boolean) => void }) {
  const { t } = useLanguage();
  const [reason, setReason] = useState("Wrong entry"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const nonce = useRef(newRequestId());
  return (
    <Dialog title="Cancel wrong entry" onClose={() => onClose(false)}>
      <form
        className="p-form p-pad"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          setError("");
          try {
            await command("expense_reverse", { id: row.id, reason: reason.trim() }, nonce.current);
            onClose(true);
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <p>
          <strong>
            {row.description} · {money(row.amount)}
          </strong>
        </p>
        <p>{t("The entry is removed from the totals and from profit. A record of the cancellation is kept.")}</p>
        <div className="p-field">
          <label htmlFor="ce-reason">{t("Reason")}</label>
          <input id="ce-reason" required minLength={5} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <ErrorBox error={error} />
        <button className="p-button danger" disabled={busy}>
          {t("Cancel wrong entry")}
        </button>
      </form>
    </Dialog>
  );
}
