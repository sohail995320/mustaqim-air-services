import { requestId as newRequestId } from "./request-id";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode, FormEvent } from "react";
import { X, ArrowRight, Search, Upload } from "lucide-react";
import { useLanguage } from "../lib/language";
import { list, minor, money, title, type Row } from "./api";
import { useQuery } from "./useQuery";
export function Empty({
  children = "No records yet.",
}: {
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <div className="p-empty">
      {typeof children === "string" ? t(children) : children}
    </div>
  );
}
export function Loading() {
  const { t } = useLanguage();
  return (
    <div className="p-loading" role="status">
      <span />
      {t("Loading…")}
    </div>
  );
}
export function ErrorBox({
  error,
  retry,
}: {
  error: string;
  retry?: () => void;
}) {
  const { t } = useLanguage();
  return error ? (
    <div className="p-error" role="alert">
      {t(error)}
      {retry && <button onClick={retry}>{t("Try again")}</button>}
    </div>
  ) : null;
}
export function Badge({ value }: { value?: string | null }) {
  const { t } = useLanguage();
  return (
    <span className={`p-badge ${value || ""}`}>
      {t(title(value || "pending"))}
    </span>
  );
}
export function Heading({
  title: heading,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <div className="p-heading">
      <div>
        <p className="p-eyebrow">{t("MUSTAQIM AIR SERVICES")}</p>
        <h1>{t(heading)}</h1>
        {description && <p>{t(description)}</p>}
      </div>
      <div className="p-actions">{children}</div>
    </div>
  );
}
export function Pagination({
  page,
  total,
  size = 25,
  onPage,
}: {
  page: number;
  total: number;
  size?: number;
  onPage: (p: number) => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="p-pagination">
      <span>
        {t("Records")}: {total}
      </span>
      <button disabled={page === 1} onClick={() => onPage(page - 1)}>
        {t("Previous")}
      </button>
      <span>
        {page} / {Math.max(1, Math.ceil(total / size))}
      </span>
      <button disabled={page * size >= total} onClick={() => onPage(page + 1)}>
        {t("Next")}
      </button>
    </div>
  );
}
export function Dialog({
  title: heading,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const { t } = useLanguage();
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="p-dialog"
      aria-labelledby={id}
      onCancel={onClose}
    >
      <div className="p-dialog-head">
        <h2 id={id}>{t(heading)}</h2>
        <button aria-label={t("Close")} onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export type Field = {
  name: string;
  label: string;
  type?: string;
  options?: string[];
  required?: boolean;
  resource?: string;
  hint?: string;
  min?: number;
  max?: number;
};
export function EntityPicker({
  resource,
  value,
  onChange,
  required = false,
  initialSearch = "",
}: {
  resource: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  initialSearch?: string;
}) {
  const [search, setSearch] = useState(initialSearch),
    [query, setQuery] = useState(initialSearch);
  const { t } = useLanguage();
  const q = useQuery(
    () => list(resource, { search: query }, 1, 50),
    [resource, query],
  );
  return (
    <div className="p-picker">
      <div className="p-search">
        <input
          aria-label={t("Search")}
          placeholder={t("Search by name or booking number")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              setQuery(search);
            }
          }}
        />
        <button
          type="button"
          aria-label={t("Search")}
          onClick={() => setQuery(search)}
        >
          <Search size={17} />
        </button>
      </div>
      <select
        aria-label={t("Select " + resource)}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{t("Select…")}</option>
        {value && !q.data?.rows.some((x) => x.id === value) && (
          <option value={value}>{value}</option>
        )}
        {q.data?.rows.map((x) => (
          <option key={x.id} value={x.id}>
            {x.number
              ? `${x.number} · ${x.customer_name}`
              : x.full_name || x.name}
          </option>
        ))}
      </select>
      {q.error && <small role="alert">{q.error}</small>}
      {(q.data?.total || 0) > 50 && (
        <small>{t("Search to find more records.")}</small>
      )}
    </div>
  );
}
export function Form({
  fields,
  initial = {},
  onSubmit,
  onDone,
  submit = "Save",
}: {
  fields: Field[];
  initial?: Row;
  onSubmit: (values: Row, nonce: string) => Promise<unknown>;
  onDone?: () => void;
  submit?: string;
}) {
  const { t } = useLanguage();
  const [values, setValues] = useState<Row>(() =>
    Object.fromEntries(
      fields.map((f) => [
        f.name,
        f.type === "url_list"
          ? (initial[f.name] || []).join("\n")
          : f.type === "money"
            ? String(Number(initial[f.name] || 0) / 100)
            : f.type === "datetime-local" && initial[f.name]
              ? new Date(new Date(initial[f.name]).getTime() + 5 * 3600000)
                  .toISOString()
                  .slice(0, 16)
              : (initial[f.name] ?? (f.type === "checkbox" ? false : "")),
      ]),
    ),
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(false);
  const nonce = useRef(newRequestId());
  const id = useId();
  const update = (key: string, value: unknown) => {
    setSuccess(false);
    setValues((v) => ({ ...v, [key]: value }));
  };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const payload = { ...initial, ...values };
      for (const f of fields) {
        if (f.type === "money") payload[f.name] = minor(String(values[f.name]));
        if (f.type === "url_list")
          payload[f.name] = String(values[f.name])
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean);
        if (f.type === "number") payload[f.name] = Number(values[f.name]);
        if (f.type === "datetime-local")
          payload[f.name] = values[f.name]
            ? `${values[f.name]}:00+05:00`
            : null;
      }
      for (const field of fields) {
        const images =
          field.type === "image"
            ? [payload[field.name]]
            : field.type === "url_list"
              ? payload[field.name]
              : [];
        for (const source of images) {
          if (!source) continue;
          const parsed = new URL(source, window.location.origin);
          if (
            parsed.origin !== window.location.origin &&
            (parsed.protocol !== "https:" ||
              !parsed.hostname.endsWith(".supabase.co"))
          )
            throw new Error(
              "Use an uploaded public image or an existing site image.",
            );
        }
      }
      await onSubmit(payload, nonce.current);
      nonce.current = newRequestId();
      setSuccess(true);
      onDone?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="p-form" onSubmit={save}>
      <div className="p-form-grid">
        {fields.map((f) => (
          <div
            className={`p-field ${["textarea", "url_list", "image", "entity"].includes(f.type || "") ? "wide" : ""}`}
            key={f.name}
          >
            <label htmlFor={id + f.name}>
              {t(f.label)}
              {f.type === "money" && " (PKR)"}
              {f.required && " *"}
            </label>
            {f.type === "entity" ? (
              <EntityPicker
                resource={f.resource!}
                required={f.required}
                value={values[f.name]}
                onChange={(v) => update(f.name, v)}
              />
            ) : f.type === "image" ? (
              <MediaField
                value={values[f.name]}
                onChange={(v) => update(f.name, v)}
              />
            ) : ["textarea", "url_list"].includes(f.type || "") ? (
              <textarea
                id={id + f.name}
                required={f.required}
                maxLength={3000}
                value={values[f.name]}
                onChange={(e) => update(f.name, e.target.value)}
              />
            ) : f.type === "select" ? (
              <select
                id={id + f.name}
                required={f.required}
                value={values[f.name]}
                onChange={(e) => update(f.name, e.target.value)}
              >
                <option value="">{t("Select…")}</option>
                {f.options?.map((v) => (
                  <option key={v} value={v}>
                    {t(title(v))}
                  </option>
                ))}
              </select>
            ) : f.type === "checkbox" ? (
              <input
                id={id + f.name}
                type="checkbox"
                checked={!!values[f.name]}
                onChange={(e) => update(f.name, e.target.checked)}
              />
            ) : (
              <input
                id={id + f.name}
                type={f.type === "money" ? "text" : f.type || "text"}
                inputMode={f.type === "money" ? "decimal" : undefined}
                min={f.min}
                max={f.max}
                maxLength={f.type === "text" || !f.type ? 500 : undefined}
                required={f.required}
                value={values[f.name]}
                onChange={(e) => update(f.name, e.target.value)}
              />
            )}{" "}
            {f.hint && <small>{t(f.hint)}</small>}
          </div>
        ))}
      </div>
      <ErrorBox error={error} />
      {success && (
        <p className="p-success" role="status">
          {t("Saved successfully.")}
        </p>
      )}
      <button className="p-button primary" disabled={busy}>
        {t(busy ? "Saving…" : submit)}
        <ArrowRight size={16} />
      </button>
    </form>
  );
}
function MediaField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <div>
      <input
        type="text"
        aria-label={t("Image URL")}
        value={value}
        placeholder="https://…"
        onChange={(e) => onChange(e.target.value)}
      />
      <label className="p-upload">
        <Upload size={18} />
        {t(busy ? "Uploading…" : "Upload public image")}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setBusy(true);
            setError("");
            try {
              const { uploadMedia } = await import("./documents");
              onChange(await uploadMedia(f));
            } catch (error) {
              setError((error as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      <small>
        {t(
          "Only public marketing images belong here. Customer documents use private storage.",
        )}
      </small>
      <ErrorBox error={error} />
      {value && (
        <img className="p-image-preview" src={value} alt="" loading="lazy" />
      )}
    </div>
  );
}
export function Cell({ name, value }: { name: string; value: unknown }) {
  if (value == null) return <>—</>;
  if (
    [
      "amount",
      "total",
      "paid",
      "balance",
      "price",
      "effective_total",
      "refunded",
      "net_profit",
      "debit",
      "credit",
      "running_balance",
    ].includes(name)
  )
    return <bdi>{money(Number(value))}</bdi>;
  if (["status", "preparation", "urgency"].includes(name))
    return <Badge value={String(value)} />;
  if (name === "image")
    return value ? (
      <img className="p-thumb" src={String(value)} alt="" loading="lazy" />
    ) : (
      <>—</>
    );
  if (typeof value === "boolean") return <>{value ? "✓" : "—"}</>;
  if (typeof value === "object") return <span>{JSON.stringify(value)}</span>;
  if (name.endsWith("_at"))
    return (
      <bdi>
        {new Date(String(value)).toLocaleString("en-PK", {
          timeZone: "Asia/Karachi",
        })}
      </bdi>
    );
  return <>{String(value)}</>;
}
