import { requestId as newRequestId } from "./request-id";
import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Download, Plus, ArrowLeft, FileText, CheckCircle } from "lucide-react";
import { useLanguage } from "../lib/language";
import { useAuth } from "./auth";
import {
  rpc,
  command,
  money,
  datePK,
  roles,
  methods,
  bookingStatuses,
  preparationStatuses,
  paymentStatus,
  title,
  type Row,
} from "./api";
import { useQuery } from "./useQuery";
import {
  Heading,
  Loading,
  ErrorBox,
  Badge,
  Empty,
  Dialog,
  Form,
  Cell,
} from "./UI";
import { ReceiveMoneyButton } from "./ReceiveMoney";
import BookingDeleteDialog from "./BookingDeleteDialog";
import { f } from "./resources";
export default function BookingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { profile } = useAuth();
  const [tab, setTab] = useState("overview"),
    [modal, setModal] = useState(""),
    [deleting, setDeleting] = useState(false),
    [selected, setSelected] = useState<Row>({}),
    [error, setError] = useState("");
  const q = useQuery(() => rpc("booking_detail", { booking_id: id }), id);
  const done = () => {
    setModal("");
    q.reload();
  };
  const show = (type: string, row: Row = {}) => {
    setSelected(row);
    setModal(type);
  };
  const action = async (fn: () => Promise<unknown>) => {
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  if (q.loading) return <Loading />;
  if (q.error || !q.data) return <ErrorBox error={q.error} retry={q.reload} />;
  const d = q.data,
    b = d.booking;
  const op = roles.operations.includes(profile?.role),
    finance = roles.finance.includes(profile?.role),
    admin = roles.admin.includes(profile?.role),
    docs = roles.documents.includes(profile?.role),
    open = !["cancelled", "completed"].includes(b.status);
  const exportDoc = (kind: string, row?: Row) =>
    action(async () => {
      const { financialPDF } = await import("./exports");
      await financialPDF(kind, d, row);
    });
  const fields =
    modal === "booking_update"
      ? [
          f("base_amount", "Base price", "money", true),
          f("discount", "Discount", "money", true),
          f("status", "Booking status", "select", true, {
            options: bookingStatuses.filter((s) => s !== "cancelled"),
          }),
          f("departure_at", "Departure date and time", "datetime-local", true),
          f("due_date", "Payment due date", "date"),
          f("notes", "Notes", "textarea"),
        ]
      : modal === "payment_create"
        ? [
            f("amount", "Amount", "money", true),
            f("method", "Payment method", "select", true, { options: methods }),
            f("reference", "Transaction reference"),
            f("paid_at", "Payment date", "date", true),
            f("notes", "Notes", "textarea"),
          ]
        : modal === "preparation_update"
          ? [
              f("preparation", "Ticket status", "select", true, {
                options: preparationStatuses,
              }),
              f("reason", "Reason for reopening", "textarea"),
            ]
          : modal === "booking_cancel"
            ? [
                f("cancellation_fee", "Cancellation charge", "money", true),
                f("reason", "Cancellation reason", "textarea", true),
              ]
            : modal === "refund_create"
              ? [
                  f("amount", "Refund amount", "money", true),
                  f("reason", "Refund reason", "textarea", true),
                ]
              : modal === "refund_update"
                ? [
                    f("status", "Refund status", "select", true, {
                      options:
                        selected.status === "requested"
                          ? admin
                            ? ["approved", "rejected"]
                            : []
                          : [
                              ...(admin ? ["rejected"] : []),
                              "processing",
                              "completed",
                            ],
                    }),
                    f("method", "Actual refund method", "select", false, {
                      options: methods,
                    }),
                    f("reference", "Transaction reference"),
                    f("paid_at", "Actual refund date", "date"),
                  ]
                : modal === "document_review"
                  ? [
                      f("status", "Review decision", "select", true, {
                        options: ["approved", "rejected"],
                      }),
                      f("reason", "Rejection reason", "textarea"),
                    ]
                  : modal === "traveler_update"
                    ? [
                        f("full_name", "Full name", "text", true),
                        f("date_of_birth", "Date of birth", "date"),
                        f("nationality", "Nationality"),
                        f("passport_number", "Passport number"),
                      ]
                    : modal === "review_save"
                      ? [
                          f("rating", "Rating", "select", true, {
                            options: ["1", "2", "3", "4", "5"],
                          }),
                          f("content", "Your review", "textarea", true),
                          f(
                            "consent",
                            "I consent to public display of my name and review",
                            "checkbox",
                          ),
                        ]
                      : [f("reason", "Reason", "textarea", true)];
  const init =
    modal === "booking_update"
      ? b
      : modal === "preparation_update"
        ? { preparation: b.preparation }
        : modal === "payment_create"
          ? { method: "cash", paid_at: datePK() }
          : modal === "refund_update"
            ? { ...selected, method: "cash", paid_at: datePK() }
            : modal === "booking_cancel"
              ? { cancellation_fee: 0 }
              : selected;
  return (
    <>
      <Link className="p-back" to="/portal/bookings">
        <ArrowLeft size={16} />
        {t("Bookings")}
      </Link>
      <Heading
        title={b.number}
        description={b.customer_name + " · " + b.service_name}
      >
        <Badge value={b.status} />
        {roles.admin.includes(profile?.role) && (
          <button className="p-button danger" onClick={() => setDeleting(true)}>
            {t("Delete Booking")}
          </button>
        )}
        {b.invoice_number && b.balance > 0 && (
          <ReceiveMoneyButton
            customerId={b.customer_id}
            bookingId={b.id}
            onDone={q.reload}
          />
        )}
        {b.invoice_number && (
          <button className="p-button" onClick={() => exportDoc("invoice")}>
            <Download size={17} />
            {t("Invoice")}
          </button>
        )}
      </Heading>
      {deleting && (
        <BookingDeleteDialog
          booking={b}
          onClose={(gone) => {
            setDeleting(false);
            if (gone) navigate("/portal/bookings");
          }}
        />
      )}
      <ErrorBox error={error} />
      <div className="p-metrics four">
        {[
          ["Total Bill", b.total],
          ["Received (وصول)", b.paid],
          ["Refunded", b.refunded],
          ["Remaining Balance (بقایا)", b.balance],
        ].map(([label, value]) => (
          <div className="p-metric" key={label}>
            <span>{t(label as string)}</span>
            <strong>
              <bdi>{money(value as number)}</bdi>
            </strong>
          </div>
        ))}
      </div>
      <div className="p-booking-route">
        <div>
          <span>{t("From")}</span>
          <h2>{b.origin || "—"}</h2>
        </div>
        <span aria-hidden="true">✈</span>
        <div>
          <span>{t("Destination")}</span>
          <h2>{b.destination}</h2>
        </div>
        <div>
          <span>{t("Departure · Pakistan time")}</span>
          <strong>
            {new Date(b.departure_at).toLocaleString("en-PK", {
              timeZone: "Asia/Karachi",
            })}
          </strong>
        </div>
        <Badge value={paymentStatus(b)} />
      </div>
      <div className="p-tabs" role="tablist">
        {["overview", "travelers", "documents", "payments", "history"].map(
          (v) => (
            <button
              key={v}
              role="tab"
              aria-selected={tab === v}
              onClick={() => setTab(v)}
            >
              {t(title(v))}
              {v === "documents" && ` (${d.documents.length})`}
            </button>
          ),
        )}
      </div>
      <div className="p-card p-pad">
        {tab === "overview" && (
          <>
            <div className="p-two-col">
              <section>
                <h2>{t("Travel details")}</h2>
                <dl className="p-detail-list">
                  {[
                    ["Booking status", <Badge value={b.status} />],
                    ["Travelers", b.travelers_count],
                    ["Return date", b.return_date || "—"],
                    ["Payment due date", b.due_date || "—"],
                    ["Discount", money(b.discount)],
                    ["Notes", b.notes || "—"],
                    ["Invoice number", b.invoice_number || t("Not invoiced")],
                  ].map(([l, v]) => (
                    <div key={String(l)}>
                      <dt>{t(String(l))}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
                {b.status === "cancelled" && (
                  <div className="p-callout">
                    <h3>{t("Cancellation")}</h3>
                    <p>{b.cancellation_reason}</p>
                    <p>
                      {t("Cancellation charge")}: {money(b.cancellation_fee)}
                    </p>
                    <p>
                      {t("Refundable balance")}:{" "}
                      {money(Math.max(0, -b.balance))}
                    </p>
                    {b.invoice_number && (
                      <button onClick={() => exportDoc("credit_note")}>
                        {t("Download credit note")}
                      </button>
                    )}
                  </div>
                )}
              </section>
              <section className="p-callout">
                <FileText size={27} />
                <h2>{t("Ticket & document preparation")}</h2>
                <Badge value={b.preparation} />
                {b.urgency && (
                  <p>
                    <Badge value={b.urgency} />
                  </p>
                )}
                <p>
                  {t(
                    "Ready, Printed and Issued require an approved actual ticket or travel voucher.",
                  )}
                </p>
                {docs && open && b.invoice_number && (
                  <button
                    className="p-button primary"
                    onClick={() => show("preparation_update")}
                  >
                    {t("Update preparation")}
                  </button>
                )}
              </section>
            </div>
            <div className="p-actions">
              {op && open && (
                <>
                  <button
                    className="p-button primary"
                    onClick={() => show("booking_update")}
                  >
                    {t("Update booking / price")}
                  </button>
                  <button
                    className="p-button danger"
                    onClick={() => show("booking_cancel")}
                  >
                    {t("Cancel booking")}
                  </button>
                </>
              )}
              {b.status === "completed" && profile?.role === "customer" && (
                <button
                  className="p-button"
                  onClick={() => show("review_save")}
                >
                  {t("Share a review")}
                </button>
              )}
              {(finance || profile?.role === "customer") && (
                <Link
                  className="p-button"
                  to={`/portal/statement?customer=${b.customer_id}`}
                >
                  {t("Customer statement")}
                </Link>
              )}
            </div>
          </>
        )}
        {tab === "travelers" && (
          <div className="p-traveler-cards">
            {d.travelers.map((r: Row, i: number) => (
              <article className="p-callout" key={r.id}>
                <small>
                  {t("Traveler")} {i + 1}
                </small>
                <h3>{r.full_name}</h3>
                <p>
                  {r.nationality} · {r.date_of_birth || "—"}
                </p>
                <p>
                  {t("Passport number")}: {r.passport_number || "—"}
                </p>
                {(op || (!b.invoice_number && profile?.role === "customer")) &&
                  open && (
                    <button onClick={() => show("traveler_update", r)}>
                      {t("Edit traveler")}
                    </button>
                  )}
              </article>
            ))}
          </div>
        )}
        {tab === "documents" && (
          <>
            <div className="p-section-heading">
              <div>
                <h2>{t("Private documents")}</h2>
                <p>
                  {t(
                    "PDF, JPEG, PNG or WebP · Maximum 5 MB after image optimization",
                  )}
                </p>
              </div>
              {open && (docs || profile?.role === "customer") && (
                <button
                  className="p-button primary"
                  onClick={() => show("upload")}
                >
                  <Plus size={17} />
                  {t("Upload document")}
                </button>
              )}
            </div>
            {!d.documents.length ? (
              <Empty />
            ) : (
              <div className="p-doc-grid">
                {d.documents.map((r: Row) => (
                  <article className="p-document" key={r.id}>
                    <FileText size={27} />
                    <div>
                      <strong>{r.original_name}</strong>
                      <small>
                        {t(title(r.kind))} · {Math.ceil(r.size_bytes / 1024)} KB
                      </small>
                    </div>
                    <Badge value={r.status} />
                    {r.expiry_date && (
                      <p>
                        {t("Expiry date")}: {r.expiry_date}
                      </p>
                    )}
                    {r.rejection_reason && (
                      <p className="p-error">{r.rejection_reason}</p>
                    )}
                    <div className="p-row-actions">
                      {r.status !== "uploading" && (
                        <button
                          onClick={() =>
                            action(async () => {
                              const { openDocument } =
                                await import("./documents");
                              await openDocument(r);
                            })
                          }
                        >
                          <Download size={15} />
                          {t("Download")}
                        </button>
                      )}
                      {docs && r.status !== "uploading" && (
                        <button onClick={() => show("document_review", r)}>
                          {t("Review")}
                        </button>
                      )}
                      {admin && !open && (
                        <button onClick={() => show("document_archive", r)}>
                          {t("Archive")}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
        {tab === "payments" && (
          <>
            <div className="p-section-heading">
              <h2>{t("Payments & receipts")}</h2>
              {finance && b.invoice_number && b.balance > 0 && (
                <button
                  className="p-button primary"
                  onClick={() => show("payment_create")}
                >
                  <Plus size={17} />
                  {t("Receive Money (وصول)")}
                </button>
              )}
            </div>
            <p className="p-muted">
              {t(
                "Record only money actually received. Online payment processing is not connected.",
              )}
            </p>
            {!d.payments.length ? (
              <Empty />
            ) : (
              <div className="p-table-wrap">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Receipt",
                        "Amount",
                        "Method",
                        "Reference",
                        "Date",
                        "Actions",
                      ].map((v) => (
                        <th key={v}>{t(v)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {d.payments.map((r: Row) => (
                      <tr key={r.id}>
                        <td>
                          {r.receipt_number}
                          {r.reversed_at && <Badge value="reversed" />}
                        </td>
                        <td>{money(r.amount)}</td>
                        <td>{t(title(r.method))}</td>
                        <td>{r.reference || "—"}</td>
                        <td>{r.paid_at}</td>
                        <td>
                          {!r.reversed_at && (
                            <div className="p-row-actions">
                              <button onClick={() => exportDoc("receipt", r)}>
                                {t("Receipt")}
                              </button>
                              {admin && (
                                <button
                                  onClick={() => show("payment_reverse", r)}
                                >
                                  {t("Reverse")}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="p-section-heading">
              <h2>{t("Refunds")}</h2>
              {finance && b.status === "cancelled" && b.balance < 0 && (
                <button
                  className="p-button"
                  onClick={() => show("refund_create")}
                >
                  {t("Request refund")}
                </button>
              )}
            </div>
            {d.refunds.map((r: Row) => (
              <div className="p-refund" key={r.id}>
                <strong>
                  {r.number} · {money(r.amount)}
                </strong>
                <Badge value={r.status} />
                <p>{r.reason}</p>
                {finance &&
                  !["completed", "rejected"].includes(r.status) &&
                  (admin || r.status !== "requested") && (
                    <button onClick={() => show("refund_update", r)}>
                      {t("Update refund")}
                    </button>
                  )}
                {r.status === "completed" && (
                  <button onClick={() => exportDoc("refund", r)}>
                    {t("Refund receipt")}
                  </button>
                )}
              </div>
            ))}
          </>
        )}
        {tab === "history" &&
          (!d.history.length ? (
            <Empty />
          ) : (
            <ol className="p-history">
              {d.history.map((r: Row) => (
                <li key={r.id}>
                  <CheckCircle size={18} />
                  <div>
                    <strong>{t(title(r.action))}</strong>
                    <small>
                      <Cell name="created_at" value={r.created_at} />
                    </small>
                  </div>
                </li>
              ))}
            </ol>
          ))}
      </div>
      {modal && (
        <Dialog
          title={modal === "upload" ? "Upload private document" : title(modal)}
          onClose={() => setModal("")}
        >
          {modal === "upload" ? (
            <UploadForm bookingId={b.id} staff={docs} onDone={done} />
          ) : (
            <>
              <p className="p-muted">
                {[
                  "booking_cancel",
                  "payment_reverse",
                  "document_archive",
                ].includes(modal)
                  ? t(
                      "This action is recorded in the audit log. Check the details before saving.",
                    )
                  : modal === "refund_update"
                    ? t(
                        "Mark Completed only after the actual refund has been paid.",
                      )
                    : ""}
              </p>
              <Form
                fields={fields}
                initial={init}
                onSubmit={(data, nonce) =>
                  command(modal, { ...data, booking_id: b.id }, nonce)
                }
                onDone={done}
              />
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
function UploadForm({
  bookingId,
  staff,
  onDone,
}: {
  bookingId: string;
  staff: boolean;
  onDone: () => void;
}) {
  const { t } = useLanguage();
  const [file, setFile] = useState<File | null>(null),
    [kind, setKind] = useState("passport"),
    [expiry, setExpiry] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const nonce = useRef(newRequestId());
  return (
    <form
      className="p-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!file || busy) return;
        setBusy(true);
        setError("");
        try {
          const { uploadDocument } = await import("./documents");
          await uploadDocument(bookingId, file, kind, expiry, nonce.current);
          onDone();
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="p-field">
        <label htmlFor="doc-kind">{t("Document type")}</label>
        <select
          id="doc-kind"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          {[
            "passport",
            "cnic",
            "photo",
            "visa",
            "other",
            ...(staff ? ["ticket", "boarding_pass", "voucher"] : []),
          ].map((k) => (
            <option key={k} value={k}>
              {t(title(k))}
            </option>
          ))}
        </select>
      </div>
      <div className="p-field">
        <label htmlFor="doc-file">{t("Choose document")}</label>
        <input
          id="doc-file"
          type="file"
          required
          accept="application/pdf,image/jpeg,image/png,image/webp"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
      </div>
      <div className="p-field">
        <label htmlFor="doc-expiry">{t("Expiry date")}</label>
        <input
          id="doc-expiry"
          type="date"
          value={expiry}
          onChange={(e) => setExpiry(e.target.value)}
        />
      </div>
      <p className="p-muted">
        {t(
          "Images are compressed. Documents remain private and are reviewed by authorized staff.",
        )}
      </p>
      <ErrorBox error={error} />
      <button className="p-button primary" disabled={busy}>
        {t(busy ? "Uploading…" : "Upload for review")}
      </button>
    </form>
  );
}
