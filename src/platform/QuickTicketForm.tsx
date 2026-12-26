import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Trash2, UserPlus } from "lucide-react";
import { useLanguage } from "../lib/language";
import { useAuth } from "./auth";
import { command, rpc, money, minor, datePK, roles, type Row } from "./api";
import { requestId as newRequestId } from "./request-id";
import { useQuery } from "./useQuery";
import { Heading, ErrorBox, Loading, EntityPicker, Dialog } from "./UI";
import { receiveMethods } from "./ReceiveMoney";

const blankPassenger = () => ({
  full_name: "",
  passport_number: "",
  nationality: "",
  date_of_birth: "",
});
const blankForm = () => ({
  customer_id: "",
  service_id: "",
  issue_date: datePK(),
  pnr: "",
  origin: "",
  destination: "",
  departure_at: "",
  return_date: "",
  base_amount: "",
  discount: "0",
  initial_payment_amount: "",
  method: "cash",
  reference: "",
  notes: "",
});
const safeMinor = (v: string) => {
  try {
    return v.trim() ? minor(v.trim()) : 0;
  } catch {
    return NaN;
  }
};

/** One-step ticket entry that matches a handwritten travel register line. */
export default function QuickTicketForm() {
  const { t, language } = useLanguage();
  const { profile } = useAuth();
  const canReceive = roles.finance.includes(profile?.role);
  const [values, setValues] = useState<Row>(blankForm());
  const [passengers, setPassengers] = useState<Row[]>([blankPassenger()]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState<Row | null>(null),
    [newCustomer, setNewCustomer] = useState(false),
    [pickerKey, setPickerKey] = useState(0),
    [pickerSearch, setPickerSearch] = useState("");
  const nonce = useRef(newRequestId());
  const catalog = useQuery(() => rpc("public_catalog", { p_id: null }), "services");
  const services: Row[] = catalog.data?.services || [];
  const serviceId =
    values.service_id ||
    services.find((s) => s.category === "flight")?.id ||
    services[0]?.id ||
    "";
  const change = (k: string, v: string) => setValues((o) => ({ ...o, [k]: v }));
  const price = safeMinor(values.base_amount),
    discount = safeMinor(values.discount),
    received = safeMinor(values.initial_payment_amount);
  const net = Number.isNaN(price) || Number.isNaN(discount) ? NaN : price - discount;
  const remaining = Number.isNaN(net) || Number.isNaN(received) ? NaN : net - received;
  const reset = () => {
    setValues(blankForm());
    setPassengers([blankPassenger()]);
    setSaved(null);
    setError("");
    setPickerKey((k) => k + 1);
    setPickerSearch("");
    nonce.current = newRequestId();
  };
  if (catalog.loading) return <Loading />;
  if (saved)
    return (
      <>
        <Heading title="New Ticket" />
        <div className="p-card p-pad">
          <div className="p-callout">
            <h2>{t("Ticket saved")}</h2>
            <p>
              {saved.number}
              {saved.invoice_number ? " · " + saved.invoice_number : ""}
            </p>
            {saved.payments?.length > 0 && (
              <p>{t("Money received was recorded with a receipt.")}</p>
            )}
          </div>
          <div className="p-row-actions">
            <button className="p-button primary" onClick={reset}>
              <Plus size={16} />
              {t("Add another ticket")}
            </button>
            <Link className="p-button" to={"/portal/bookings/" + saved.booking_id}>
              {t("View booking")}
            </Link>
          </div>
        </div>
      </>
    );
  return (
    <>
      <Heading
        title="New Ticket"
        description="Fill the line like the register. One click saves the ticket, invoice and any money received."
      />
      <div className="p-card p-pad">
        <form
          className="p-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setError("");
            if (Number.isNaN(net) || Number.isNaN(received)) {
              setError("Enter amounts like 12500 or 12500.50");
              return;
            }
            setBusy(true);
            try {
              const result = await command(
                "quick_booking_create",
                {
                  customer_id: values.customer_id,
                  service_id: serviceId || null,
                  issue_date: values.issue_date || null,
                  pnr: values.pnr || null,
                  origin: values.origin.trim() || null,
                  destination: values.destination.trim(),
                  departure_at: values.departure_at,
                  return_date: values.return_date || null,
                  travelers: passengers.map((p) => ({
                    full_name: p.full_name.trim(),
                    passport_number: p.passport_number.trim() || null,
                    nationality: p.nationality.trim() || null,
                    date_of_birth: p.date_of_birth || null,
                  })),
                  base_amount: price,
                  discount,
                  initial_payment_amount: received > 0 ? received : 0,
                  method: received > 0 ? values.method : null,
                  reference: values.reference.trim() || null,
                  notes: values.notes.trim() || null,
                },
                nonce.current,
              );
              setSaved(result);
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="p-form-grid">
            <div className="p-field wide">
              <label>{t("Customer / Party")} *</label>
              <EntityPicker
                key={pickerKey}
                resource="customers"
                value={values.customer_id}
                initialSearch={pickerSearch}
                onChange={(v) => change("customer_id", v)}
                required
              />
              <button type="button" className="p-button" onClick={() => setNewCustomer(true)}>
                <UserPlus size={16} />
                {t("+ New Customer")}
              </button>
            </div>
            <div className="p-field">
              <label htmlFor="qt-service">{t("Service")}</label>
              <select
                id="qt-service"
                value={serviceId}
                onChange={(e) => change("service_id", e.target.value)}
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {language === "ur" && s.name_ur ? s.name_ur : s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="p-field">
              <label htmlFor="qt-issue">{t("Issue Date")}</label>
              <input
                id="qt-issue"
                type="date"
                max={datePK()}
                value={values.issue_date}
                onChange={(e) => change("issue_date", e.target.value)}
              />
            </div>
            <div className="p-field">
              <label htmlFor="qt-pnr">{t("PNR")}</label>
              <input
                id="qt-pnr"
                maxLength={20}
                autoCapitalize="characters"
                placeholder="9YVVBD"
                value={values.pnr}
                onChange={(e) =>
                  change("pnr", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
                }
              />
            </div>
            <div className="p-field">
              <label htmlFor="qt-origin">{t("Sector From (Origin)")}</label>
              <input
                id="qt-origin"
                maxLength={60}
                placeholder="ISB"
                value={values.origin}
                onChange={(e) => change("origin", e.target.value.toUpperCase())}
              />
            </div>
            <div className="p-field">
              <label htmlFor="qt-destination">{t("Sector To (Destination)")} *</label>
              <input
                id="qt-destination"
                required
                maxLength={80}
                placeholder="RUH"
                value={values.destination}
                onChange={(e) => change("destination", e.target.value.toUpperCase())}
              />
            </div>
            <div className="p-field">
              <label htmlFor="qt-flight">{t("Flight Date")} *</label>
              <input
                id="qt-flight"
                type="date"
                required
                value={values.departure_at}
                onChange={(e) => change("departure_at", e.target.value)}
              />
            </div>
            <div className="p-field">
              <label htmlFor="qt-return">{t("Return Date (optional)")}</label>
              <input
                id="qt-return"
                type="date"
                min={values.departure_at || undefined}
                value={values.return_date}
                onChange={(e) => change("return_date", e.target.value)}
              />
            </div>
          </div>
          <div className="p-section-heading">
            <h2>{t("Passenger(s)")}</h2>
            <button
              type="button"
              disabled={passengers.length >= 30}
              onClick={() => setPassengers((v) => [...v, blankPassenger()])}
            >
              <Plus size={16} />
              {t("Add passenger")}
            </button>
          </div>
          {passengers.map((p, i) => (
            <fieldset className="p-traveler" key={i}>
              <legend>
                {t("Passenger")} {i + 1}
              </legend>
              <div className="p-form-grid">
                {[
                  ["full_name", "Full name"],
                  ["passport_number", "Passport number (optional)"],
                  ["nationality", "Nationality (optional)"],
                  ["date_of_birth", "Date of birth (optional)"],
                ].map(([k, l]) => (
                  <div className="p-field" key={k}>
                    <label htmlFor={`qt-p${i}-${k}`}>
                      {t(l)}
                      {k === "full_name" && " *"}
                    </label>
                    <input
                      id={`qt-p${i}-${k}`}
                      type={k === "date_of_birth" ? "date" : "text"}
                      max={k === "date_of_birth" ? datePK() : undefined}
                      required={k === "full_name"}
                      minLength={k === "full_name" ? 2 : undefined}
                      value={p[k]}
                      onChange={(e) =>
                        setPassengers((v) =>
                          v.map((x, n) => (n === i ? { ...x, [k]: e.target.value } : x)),
                        )
                      }
                    />
                  </div>
                ))}
              </div>
              {passengers.length > 1 && (
                <button
                  type="button"
                  className="p-danger"
                  onClick={() => setPassengers((v) => v.filter((_, n) => n !== i))}
                >
                  <Trash2 size={16} />
                  {t("Remove passenger")}
                </button>
              )}
            </fieldset>
          ))}
          <div className="p-form-grid">
            <div className="p-field">
              <label htmlFor="qt-price">{t("Price")}</label>
              <input
                id="qt-price"
                inputMode="decimal"
                placeholder="0.00"
                value={values.base_amount}
                onChange={(e) => change("base_amount", e.target.value)}
              />
            </div>
            <div className="p-field">
              <label htmlFor="qt-discount">{t("Discount")}</label>
              <input
                id="qt-discount"
                inputMode="decimal"
                value={values.discount}
                onChange={(e) => change("discount", e.target.value)}
              />
            </div>
            <div className="p-callout">
              {t("Net Total")}: <strong>{Number.isNaN(net) ? "—" : money(net)}</strong>
              {!Number.isNaN(net) && net < 0 && <p>{t("Discount cannot be more than the price")}</p>}
              {price === 0 && <p>{t("Leave the price empty to save only as an inquiry.")}</p>}
            </div>
          </div>
          {canReceive && (
            <>
              <div className="p-section-heading">
                <h2>{t("Money Received Now (وصول) — optional")}</h2>
              </div>
              <div className="p-form-grid">
                <div className="p-field">
                  <label htmlFor="qt-received">{t("Amount Received")}</label>
                  <input
                    id="qt-received"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={values.initial_payment_amount}
                    onChange={(e) => change("initial_payment_amount", e.target.value)}
                  />
                </div>
                {received > 0 && (
                  <>
                    <div className="p-field">
                      <label htmlFor="qt-method">{t("Payment Method")}</label>
                      <select
                        id="qt-method"
                        value={values.method}
                        onChange={(e) => change("method", e.target.value)}
                      >
                        {receiveMethods.map(([v, l]) => (
                          <option key={v} value={v}>
                            {t(l)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="p-field">
                      <label htmlFor="qt-ref">
                        {t("Reference")} {values.method !== "cash" && "*"}
                      </label>
                      <input
                        id="qt-ref"
                        required={values.method !== "cash"}
                        maxLength={100}
                        value={values.reference}
                        onChange={(e) => change("reference", e.target.value)}
                      />
                    </div>
                  </>
                )}
                {!Number.isNaN(remaining) && net > 0 && (
                  <div className="p-callout">
                    {t("Remaining Balance (بقایا)")}: <strong>{money(remaining)}</strong>
                  </div>
                )}
              </div>
            </>
          )}
          <div className="p-field">
            <label htmlFor="qt-notes">{t("Notes")}</label>
            <textarea
              id="qt-notes"
              maxLength={3000}
              value={values.notes}
              onChange={(e) => change("notes", e.target.value)}
            />
          </div>
          <ErrorBox error={error || catalog.error} />
          <button className="p-button primary" disabled={busy || !values.customer_id}>
            {t(busy ? "Saving…" : "Save Ticket")}
          </button>
        </form>
      </div>
      {newCustomer && (
        <NewCustomerDialog
          onClose={() => setNewCustomer(false)}
          onCreated={(id, name) => {
            change("customer_id", id);
            setPickerSearch(name);
            setPickerKey((k) => k + 1);
            setNewCustomer(false);
          }}
        />
      )}
    </>
  );
}

function NewCustomerDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string, name: string) => void;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState(""),
    [phone, setPhone] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const nonce = useRef(newRequestId());
  return (
    <Dialog title="New Customer" onClose={onClose}>
      <form
        className="p-form p-pad"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          setError("");
          try {
            const r = await command(
              "customer_save",
              { full_name: name.trim(), phone: phone.trim() },
              nonce.current,
            );
            onCreated(r.id, name.trim());
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="p-field">
          <label htmlFor="nc-name">{t("Full name")} *</label>
          <input
            id="nc-name"
            required
            minLength={2}
            maxLength={150}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="p-field">
          <label htmlFor="nc-phone">{t("Phone")}</label>
          <input id="nc-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <ErrorBox error={error} />
        <button className="p-button primary" disabled={busy}>
          {t(busy ? "Saving…" : "Save Customer")}
        </button>
      </form>
    </Dialog>
  );
}
