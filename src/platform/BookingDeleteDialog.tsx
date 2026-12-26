import { useRef, useState } from "react";
import { useLanguage } from "../lib/language";
import { command, type Row } from "./api";
import { requestId as newRequestId } from "./request-id";
import { Dialog, ErrorBox } from "./UI";

/** Admin-only delete for wrong or duplicate tickets. The database refuses it while received money exists. */
export default function BookingDeleteDialog({
  booking,
  onClose,
}: {
  booking: Row;
  onClose: (deleted: boolean) => void;
}) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [reason, setReason] = useState("");
  const nonce = useRef(newRequestId());
  return (
    <Dialog title="Delete Booking" onClose={() => onClose(false)}>
      <form
        className="p-form p-pad"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          setError("");
          try {
            await command(
              "booking_delete",
              { booking_id: booking.id, reason: reason.trim() || null },
              nonce.current,
            );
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
            {[booking.number, booking.pnr, booking.customer_name].filter(Boolean).join(" · ")}
          </strong>
        </p>
        <p>
          {t(
            "This removes the ticket and its invoice from the customer's Khata. A full copy is kept in the Audit Log. If money was received, reverse the payment first (or cancel the booking instead).",
          )}
        </p>
        <div className="p-field">
          <label htmlFor="bd-reason">{t("Reason (optional)")}</label>
          <input id="bd-reason" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <ErrorBox error={error} />
        <div className="p-row-actions">
          <button className="p-button danger" disabled={busy}>
            {t(busy ? "Deleting…" : "Delete Booking")}
          </button>
          <button type="button" className="p-button" disabled={busy} onClick={() => onClose(false)}>
            {t("Cancel")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
