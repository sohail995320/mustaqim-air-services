import { useRef, useState } from "react";
import { HandCoins } from "lucide-react";
import { useLanguage } from "../lib/language";
import { useAuth } from "./auth";
import { command, list, money, minor, datePK, roles, supabase, type Row } from "./api";
import { requestId as newRequestId } from "./request-id";
import { useQuery } from "./useQuery";
import { Dialog, EntityPicker, ErrorBox } from "./UI";

export const receiveMethods: [string, string][] = [
  ["cash", "Cash"],
  ["bank_transfer", "Bank Transfer"],
  ["easypaisa", "EasyPaisa"],
  ["jazzcash", "JazzCash"],
  ["card", "Card"],
];

type Props = {
  customerId?: string;
  bookingId?: string;
  onDone?: () => void;
  className?: string;
};

/** High-contrast "+ Receive Money (وصول)" button. Visible only to roles that may record payments. */
export function ReceiveMoneyButton({
  customerId,
  bookingId,
  onDone,
  className = "p-button receive",
}: Props) {
  const { t } = useLanguage();
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  if (!profile || !roles.finance.includes(profile.role)) return null;
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <HandCoins size={17} />
        {t("+ Receive Money (وصول)")}
      </button>
      {open && (
        <ReceiveMoneyDialog
          customerId={customerId}
          bookingId={bookingId}
          onClose={(changed) => {
            setOpen(false);
            if (changed) onDone?.();
          }}
        />
      )}
    </>
  );
}

function ReceiveMoneyDialog({
  customerId,
  bookingId,
  onClose,
}: {
  customerId?: string;
  bookingId?: string;
  onClose: (changed: boolean) => void;
}) {
  const { t } = useLanguage();
  const [customer, setCustomer] = useState(customerId || "");
  const [booking, setBooking] = useState(bookingId || "");
  const [values, setValues] = useState<Row>({
    amount: "",
    method: "cash",
    reference: "",
    paid_at: datePK(),
    notes: "",
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [result, setResult] = useState<Row | null>(null);
  const nonce = useRef(newRequestId());
  const name = useQuery(async () => {
    if (!customer || !supabase) return null;
    const { data } = await supabase
      .from("customers")
      .select("full_name")
      .eq("id", customer)
      .maybeSingle();
    return data?.full_name || null;
  }, customer);
  const open = useQuery(
    async () =>
      customer
        ? list("bookings", { customer_id: customer, outstanding: "true" }, 1, 100)
        : { rows: [], total: 0 },
    customer,
  );
  const remaining = (open.data?.rows || []).reduce(
    (sum: number, r: Row) => sum + Number(r.balance || 0),
    0,
  );
  const set = (k: string, v: string) => setValues((o) => ({ ...o, [k]: v }));
  const cash = values.method === "cash";
  return (
    <Dialog title="Receive Money (وصول)" onClose={() => onClose(!!result)}>
      {result ? (
        <div className="p-pad">
          <div className="p-callout">
            <p>
              <strong>{t("Money received and saved.")}</strong>
            </p>
            <p>
              {t("Amount")}: {money(result.amount)} ·{" "}
              {t("Receipts created")}: {result.payments?.length || 1}
            </p>
          </div>
          <button className="p-button primary" onClick={() => onClose(true)}>
            {t("Done")}
          </button>
        </div>
      ) : (
        <form
          className="p-form p-pad"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setBusy(true);
            setError("");
            try {
              const r = await command(
                "customer_payment_create",
                {
                  customer_id: customer,
                  booking_id: booking || null,
                  amount: minor(String(values.amount).trim()),
                  method: values.method,
                  reference: values.reference.trim() || null,
                  paid_at: values.paid_at || null,
                  notes: values.notes.trim() || null,
                },
                nonce.current,
              );
              setResult({ ...r, amount: minor(String(values.amount).trim()) });
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="p-field wide">
            <label>{t("Customer / Party")} *</label>
            {customerId ? (
              <strong>{name.data || "…"}</strong>
            ) : (
              <EntityPicker
                resource="customers"
                value={customer}
                onChange={(v) => {
                  setCustomer(v);
                  setBooking("");
                }}
                required
              />
            )}
          </div>
          {customer && (
            <div className="p-callout">
              {t("Remaining Balance (بقایا)")}: <strong>{money(remaining)}</strong>
            </div>
          )}
          {customer && !bookingId && (
            <div className="p-field wide">
              <label htmlFor="rm-booking">{t("Apply to")}</label>
              <select
                id="rm-booking"
                value={booking}
                onChange={(e) => setBooking(e.target.value)}
              >
                <option value="">
                  {t("Overall account balance (oldest ticket first)")}
                </option>
                {open.data?.rows.map((r: Row) => (
                  <option key={r.id} value={r.id}>
                    {[r.number, r.pnr, r.origin && r.destination ? r.origin + "-" + r.destination : r.destination]
                      .filter(Boolean)
                      .join(" · ")}{" "}
                    — {money(r.balance)}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="p-form-grid">
            <div className="p-field">
              <label htmlFor="rm-amount">{t("Amount Received")} *</label>
              <input
                id="rm-amount"
                required
                inputMode="decimal"
                placeholder="0.00"
                value={values.amount}
                onChange={(e) => set("amount", e.target.value)}
              />
            </div>
            <div className="p-field">
              <label htmlFor="rm-method">{t("Payment Method")} *</label>
              <select
                id="rm-method"
                value={values.method}
                onChange={(e) => set("method", e.target.value)}
              >
                {receiveMethods.map(([v, l]) => (
                  <option key={v} value={v}>
                    {t(l)}
                  </option>
                ))}
              </select>
            </div>
            <div className="p-field">
              <label htmlFor="rm-ref">
                {t("Reference")} {!cash && "*"}
              </label>
              <input
                id="rm-ref"
                required={!cash}
                value={values.reference}
                maxLength={100}
                onChange={(e) => set("reference", e.target.value)}
              />
            </div>
            <div className="p-field">
              <label htmlFor="rm-date">{t("Date")}</label>
              <input
                id="rm-date"
                type="date"
                max={datePK()}
                value={values.paid_at}
                onChange={(e) => set("paid_at", e.target.value)}
              />
            </div>
          </div>
          <div className="p-field">
            <label htmlFor="rm-notes">{t("Notes")}</label>
            <input
              id="rm-notes"
              maxLength={500}
              value={values.notes}
              onChange={(e) => set("notes", e.target.value)}
            />
          </div>
          <ErrorBox error={error} />
          <button className="p-button primary" disabled={busy || !customer}>
            {t(busy ? "Saving…" : "Save Money Received")}
          </button>
        </form>
      )}
    </Dialog>
  );
}
