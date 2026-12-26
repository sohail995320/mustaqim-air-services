import { requestId as newRequestId } from "./request-id";
import { useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";
import { useLanguage } from "../lib/language";
import { useAuth } from "./auth";
import { command, rpc, money, type Row } from "./api";
import { useQuery } from "./useQuery";
import { Heading, ErrorBox, Loading, EntityPicker } from "./UI";
import QuickTicketForm from "./QuickTicketForm";
export default function BookingForm() {
  const { profile } = useAuth();
  // Counter staff get the one-step Khata ticket entry; customers keep the request form.
  return profile && profile.role !== "customer" ? (
    <QuickTicketForm />
  ) : (
    <CustomerRequestForm />
  );
}
function CustomerRequestForm() {
  const { t, language } = useLanguage();
  const { profile } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [values, setValues] = useState<Row>({
    service_id: params.get("service") || "",
    package_id: params.get("package") || "",
    origin: "",
    destination: "",
    departure_at: "",
    return_date: "",
    notes: "",
    customer_id: "",
  });
  const [travelers, setTravelers] = useState<Row[]>([
    {
      full_name: "",
      date_of_birth: "",
      nationality: "Pakistan",
      passport_number: "",
    },
  ]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const nonce = useRef(newRequestId());
  const catalog = useQuery(
    () => rpc("public_catalog", { p_id: values.package_id || null }),
    values.package_id,
  );
  const pkg = catalog.data?.packages?.find(
    (p: Row) => p.id === values.package_id,
  );
  const change = (k: string, v: string) =>
    setValues((old) => ({ ...old, [k]: v }));
  return (
    <>
      <Heading
        title="Request a booking"
        description="Our team confirms availability and pricing. A request is not an issued ticket."
      />
      <div className="p-card p-pad">
        {catalog.loading ? (
          <Loading />
        ) : (
          <form
            className="p-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              setBusy(true);
              setError("");
              try {
                const result = await command(
                  "booking_create",
                  {
                    ...values,
                    departure_at: values.departure_at
                      ? values.departure_at + ":00+05:00"
                      : null,
                    service_id: pkg?.service_id || values.service_id,
                    travelers,
                  },
                  nonce.current,
                );
                navigate("/portal/bookings/" + result.id);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="p-form-grid">
              {profile?.role !== "customer" && (
                <div className="p-field wide">
                  <label>{t("Customer")} *</label>
                  <EntityPicker
                    resource="customers"
                    value={values.customer_id}
                    onChange={(v) => change("customer_id", v)}
                    required
                  />
                </div>
              )}
              {pkg ? (
                <div className="p-callout wide">
                  <h2>
                    {language === "ur" && pkg.name_ur ? pkg.name_ur : pkg.name}
                  </h2>
                  <p>
                    {pkg.destination} · {pkg.start_date} → {pkg.end_date}
                  </p>
                  <p>
                    {money(pkg.price)} {t("per traveler")} ·{" "}
                    {pkg.available_seats} {t("seats available")}
                  </p>
                </div>
              ) : (
                <div className="p-field">
                  <label htmlFor="booking-service">{t("Service")} *</label>
                  <select
                    id="booking-service"
                    required
                    value={values.service_id}
                    onChange={(e) => change("service_id", e.target.value)}
                  >
                    <option value="">{t("Select…")}</option>
                    {catalog.data?.services.map((s: Row) => (
                      <option key={s.id} value={s.id}>
                        {language === "ur" && s.name_ur ? s.name_ur : s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {(!pkg
                ? ["origin", "destination", "departure_at", "return_date"]
                : ["origin"]
              ).map((k) => (
                <div className="p-field" key={k}>
                  <label htmlFor={"booking-" + k}>
                    {t(
                      (
                        {
                          origin: "Origin",
                          destination: "Destination",
                          departure_at: "Departure date and time",
                          return_date: "Return date",
                        } as Row
                      )[k],
                    )}
                  </label>
                  <input
                    id={"booking-" + k}
                    type={
                      k === "departure_at"
                        ? "datetime-local"
                        : k === "return_date"
                          ? "date"
                          : "text"
                    }
                    required={["destination", "departure_at"].includes(k)}
                    value={values[k]}
                    onChange={(e) => change(k, e.target.value)}
                  />
                </div>
              ))}
            </div>
            <div className="p-section-heading">
              <h2>{t("Travelers")}</h2>
              <button
                type="button"
                disabled={travelers.length >= 30}
                onClick={() =>
                  setTravelers((v) => [
                    ...v,
                    {
                      full_name: "",
                      date_of_birth: "",
                      nationality: "Pakistan",
                      passport_number: "",
                    },
                  ])
                }
              >
                <Plus size={16} />
                {t("Add traveler")}
              </button>
            </div>
            {travelers.map((traveler, i) => (
              <fieldset className="p-traveler" key={i}>
                <legend>
                  {t("Traveler")} {i + 1}
                </legend>
                <div className="p-form-grid">
                  {[
                    ["full_name", "Full name"],
                    ["date_of_birth", "Date of birth"],
                    ["nationality", "Nationality"],
                    ["passport_number", "Passport number"],
                  ].map(([k, l]) => (
                    <div className="p-field" key={k}>
                      <label htmlFor={`traveler-${i}-${k}`}>{t(l)}</label>
                      <input
                        id={`traveler-${i}-${k}`}
                        type={k === "date_of_birth" ? "date" : "text"}
                        max={
                          k === "date_of_birth"
                            ? new Date().toISOString().slice(0, 10)
                            : undefined
                        }
                        required={k === "full_name"}
                        minLength={k === "full_name" ? 2 : undefined}
                        value={traveler[k]}
                        onChange={(e) =>
                          setTravelers((v) =>
                            v.map((x, n) =>
                              n === i ? { ...x, [k]: e.target.value } : x,
                            ),
                          )
                        }
                      />
                    </div>
                  ))}
                </div>
                {travelers.length > 1 && (
                  <button
                    type="button"
                    className="p-danger"
                    onClick={() =>
                      setTravelers((v) => v.filter((_, n) => n !== i))
                    }
                  >
                    <Trash2 size={16} />
                    {t("Remove traveler")}
                  </button>
                )}
              </fieldset>
            ))}
            <div className="p-field">
              <label htmlFor="booking-notes">
                {t("Notes and special requirements")}
              </label>
              <textarea
                id="booking-notes"
                value={values.notes}
                maxLength={3000}
                onChange={(e) => change("notes", e.target.value)}
              />
            </div>
            <ErrorBox error={error || catalog.error} />
            <button
              className="p-button primary"
              disabled={busy || !catalog.data}
            >
              {t(busy ? "Saving…" : "Submit booking request")}
            </button>
          </form>
        )}
      </div>
    </>
  );
}
