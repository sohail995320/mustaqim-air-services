import { useRef, useState } from "react";
import { useLanguage } from "../lib/language";
import { command, type Row } from "./api";
import { requestId as newRequestId } from "./request-id";
import { Dialog, ErrorBox } from "./UI";

/** Safe "Delete Customer" for wrong entries. The database refuses deletion when money or invoices exist. */
export default function CustomerRemoveDialog({
  customer,
  onClose,
}: {
  customer: Row;
  onClose: (changed: boolean) => void;
}) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [done, setDone] = useState("");
  const nonce = useRef({ delete: newRequestId(), archive: newRequestId() });
  const run = async (mode: "delete" | "archive") => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await command(
        "customer_delete_or_archive",
        { customer_id: customer.id, mode },
        nonce.current[mode],
      );
      setDone(mode === "delete" ? "Customer deleted." : "Customer hidden from the active list.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog title="Delete Customer" onClose={() => onClose(!!done)}>
      <div className="p-pad p-form">
        {done ? (
          <>
            <div className="p-callout">
              <strong>{t(done)}</strong>
            </div>
            <button className="p-button primary" onClick={() => onClose(true)}>
              {t("Done")}
            </button>
          </>
        ) : (
          <>
            <p>
              <strong>{customer.full_name}</strong>
            </p>
            <p>
              {t(
                "Delete removes the customer and any tickets that have no money received. It is refused if money was received, or if documents, reviews or supplier costs exist. Then use Archive / Hide Wrong Entry: the customer leaves the active list but the accounts stay correct.",
              )}
            </p>
            <ErrorBox error={error} />
            <div className="p-row-actions">
              <button className="p-button danger" disabled={busy} onClick={() => run("delete")}>
                {t("Delete Customer")}
              </button>
              <button className="p-button primary" disabled={busy} onClick={() => run("archive")}>
                {t("Archive / Hide Wrong Entry")}
              </button>
              <button className="p-button" disabled={busy} onClick={() => onClose(false)}>
                {t("Cancel")}
              </button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
