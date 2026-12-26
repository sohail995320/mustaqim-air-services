import { useRef, useState } from "react";
import { Download, Printer, Plus } from "lucide-react";
import { useLanguage } from "../lib/language";
import { useAuth } from "./auth";
import { payablesCommand, rpc, money, minor, datePK, roles, type Row } from "./api";
import { requestId as newRequestId } from "./request-id";
import { useQuery } from "./useQuery";
import { Heading, Loading, ErrorBox, Empty, Pagination, Dialog } from "./UI";
import { receiveMethods } from "./ReceiveMoney";

const columns = ["entry_date", "description", "payable_owed", "payable_paid", "payable_remaining"];
const englishHead: Record<string, string> = {
  entry_date: "Date",
  description: "Reason",
  payable_owed: "We Owe",
  payable_paid: "We Paid",
  payable_remaining: "Remaining",
};

/** "Agency owes someone" khata: people or companies we owe, what we paid, and what is still left. */
export default function AgencyOwes() {
  const { t } = useLanguage();
  const { profile } = useAuth();
  const admin = roles.admin.includes(profile?.role);
  const [selected, setSelected] = useState<Row | null>(null),
    [search, setSearch] = useState(""),
    [hidden, setHidden] = useState(false),
    [page, setPage] = useState(1),
    [dialog, setDialog] = useState<{ type: "party" | "owed" | "paid"; party?: Row } | null>(null);
  const q = useQuery(
    () => rpc("payables_list", { search, archived: hidden, page }),
    [search, hidden, page],
  );
  if (selected)
    return (
      <PartyKhata
        party={selected}
        admin={admin}
        onBack={() => {
          setSelected(null);
          q.reload();
        }}
      />
    );
  return (
    <>
      <Heading
        title="Agency Owes (ہمارے ذمے)"
        description="People or companies the agency owes money to, what has been paid, and how much is still left."
      >
        <button className="p-button primary" onClick={() => setDialog({ type: "party" })}>
          <Plus size={16} />
          {t("+ New Person / Company")}
        </button>
        {admin && (
          <label className="p-check">
            <input type="checkbox" checked={hidden} onChange={(e) => { setPage(1); setHidden(e.target.checked); }} />
            {t("Show hidden")}
          </label>
        )}
      </Heading>
      {q.data && !hidden && (
        <div className="p-callout">
          {t("Total still to pay")}: <strong>{money(q.data.total_remaining)}</strong>
        </div>
      )}
      <div className="p-card p-pad">
        <div className="p-filters">
          <label>
            {t("Search")}
            <input value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} />
          </label>
        </div>
      </div>
      <ErrorBox error={q.error} retry={q.reload} />
      <div className="p-card">
        {q.loading ? (
          <Loading />
        ) : q.data?.rows.length ? (
          <div className="p-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t("Name")}</th>
                  <th>{t("Phone")}</th>
                  <th>{t("We Owe")}</th>
                  <th>{t("We Paid")}</th>
                  <th>{t("Remaining")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {q.data.rows.map((r: Row) => (
                  <tr key={r.id}>
                    <td><strong>{r.name}</strong></td>
                    <td>{r.phone || "—"}</td>
                    <td><bdi>{money(r.owed)}</bdi></td>
                    <td><bdi>{money(r.paid)}</bdi></td>
                    <td>
                      <strong><bdi>{money(Math.abs(r.remaining))}</bdi></strong>{" "}
                      <small>{r.remaining > 0 ? t("we owe") : r.remaining < 0 ? t("advance paid") : t("settled")}</small>
                    </td>
                    <td className="p-row-actions">
                      <button onClick={() => setSelected(r)}>{t("Open Khata")}</button>
                      <button onClick={() => setDialog({ type: "owed", party: r })}>{t("+ We Owe")}</button>
                      <button className="p-button receive small" onClick={() => setDialog({ type: "paid", party: r })}>
                        {t("+ We Paid")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No people or companies yet. Press + New Person / Company.</Empty>
        )}
        {q.data && <Pagination page={page} total={q.data.total} size={50} onPage={setPage} />}
      </div>
      {dialog && (
        <PartyDialogs
          dialog={dialog}
          onClose={(changed) => {
            setDialog(null);
            if (changed) q.reload();
          }}
        />
      )}
    </>
  );
}

function PartyDialogs({
  dialog,
  onClose,
}: {
  dialog: { type: "party" | "owed" | "paid"; party?: Row };
  onClose: (changed: boolean) => void;
}) {
  const { t } = useLanguage();
  const [v, setV] = useState<Row>({
    name: "",
    phone: "",
    notes: "",
    amount: "",
    entry_date: datePK(),
    description: "",
    method: "cash",
    reference: "",
    in_profit: true,
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const nonce = useRef(newRequestId());
  const set = (k: string, val: string | boolean) => setV((o) => ({ ...o, [k]: val }));
  const isParty = dialog.type === "party";
  const paid = dialog.type === "paid";
  return (
    <Dialog
      title={isParty ? "New Person / Company" : paid ? "We Paid (ادا کیا)" : "We Owe (ادھار / ذمے)"}
      onClose={() => onClose(false)}
    >
      <form
        className="p-form p-pad"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          setError("");
          try {
            if (isParty)
              await payablesCommand(
                "party_save",
                { name: v.name.trim(), phone: v.phone.trim(), notes: v.notes.trim() },
                nonce.current,
              );
            else
              await payablesCommand(
                "entry_create",
                {
                  party_id: dialog.party!.id,
                  kind: dialog.type,
                  amount: minor(String(v.amount).trim()),
                  entry_date: v.entry_date,
                  description: v.description.trim(),
                  method: paid ? v.method : null,
                  reference: paid ? v.reference.trim() || null : null,
                  in_profit: paid ? v.in_profit : true,
                },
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
        {!isParty && (
          <p>
            <strong>{dialog.party!.name}</strong>
          </p>
        )}
        {isParty ? (
          <>
            <div className="p-field">
              <label htmlFor="ap-name">{t("Name")} *</label>
              <input id="ap-name" required minLength={2} value={v.name} onChange={(e) => set("name", e.target.value)} />
            </div>
            <div className="p-field">
              <label htmlFor="ap-phone">{t("Phone")}</label>
              <input id="ap-phone" value={v.phone} onChange={(e) => set("phone", e.target.value)} />
            </div>
            <div className="p-field">
              <label htmlFor="ap-notes">{t("Notes")}</label>
              <input id="ap-notes" maxLength={500} value={v.notes} onChange={(e) => set("notes", e.target.value)} />
            </div>
          </>
        ) : (
          <>
            <div className="p-field">
              <label htmlFor="ap-amount">{t("Amount")} *</label>
              <input id="ap-amount" required inputMode="decimal" placeholder="0.00" value={v.amount} onChange={(e) => set("amount", e.target.value)} />
            </div>
            <div className="p-field">
              <label htmlFor="ap-desc">{t("What is it for? (type the reason)")} *</label>
              <input id="ap-desc" required minLength={2} maxLength={300} value={v.description} onChange={(e) => set("description", e.target.value)} />
            </div>
            <div className="p-field">
              <label htmlFor="ap-date">{t("Date")}</label>
              <input id="ap-date" type="date" max={datePK()} value={v.entry_date} onChange={(e) => set("entry_date", e.target.value)} />
            </div>
            {paid && (
              <>
                <div className="p-field">
                  <label htmlFor="ap-method">{t("Paid by")}</label>
                  <select id="ap-method" value={v.method} onChange={(e) => set("method", e.target.value)}>
                    {receiveMethods.map(([val, l]) => (
                      <option key={val} value={val}>{t(l)}</option>
                    ))}
                  </select>
                </div>
                {v.method !== "cash" && (
                  <div className="p-field">
                    <label htmlFor="ap-ref">{t("Reference")} *</label>
                    <input id="ap-ref" required value={v.reference} onChange={(e) => set("reference", e.target.value)} />
                  </div>
                )}
                <label className="p-check">
                  <input type="checkbox" checked={v.in_profit} onChange={(e) => set("in_profit", e.target.checked)} />
                  {t("Counts as a business cost in profit (untick for loan repayment)")}
                </label>
              </>
            )}
          </>
        )}
        <ErrorBox error={error} />
        <button className="p-button primary" disabled={busy}>
          {t(busy ? "Saving…" : "Save")}
        </button>
      </form>
    </Dialog>
  );
}

function PartyKhata({ party, admin, onBack }: { party: Row; admin: boolean; onBack: () => void }) {
  const { t } = useLanguage();
  const [page, setPage] = useState(1),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [dialog, setDialog] = useState<"owed" | "paid" | null>(null),
    [cancel, setCancel] = useState<Row | null>(null);
  const fetchPage = (p: number, size = 100) =>
    rpc("payable_statement", { party_id: party.id, filters: {}, page: p, page_size: size });
  const q = useQuery(() => fetchPage(page), [page, party.id]);
  const exportData = async (format: string) => {
    setBusy(true);
    setError("");
    try {
      const first: Row = await fetchPage(1, 500);
      const rows = [...first.rows];
      for (let p = 2; p <= Math.ceil(first.total / 500); p++) rows.push(...(await fetchPage(p, 500)).rows);
      const out = rows.map((r: Row) => ({
        entry_date: r.entry_date,
        description: r.description + (r.kind === "paid" ? " (paid)" : ""),
        payable_owed: r.owed,
        payable_paid: r.paid,
        payable_remaining: r.remaining,
      }));
      const ex = await import("./exports");
      const totals = `Total owed: ${money(first.total_owed)} | Total paid: ${money(first.total_paid)} | Remaining: ${money(first.closing)}`;
      const info = { customer: party.name, contact: party.phone };
      if (format === "pdf") await ex.reportPDF("Agency Owes Statement", columns, out, info, totals, true, englishHead);
      else await ex.reportXLSX("Agency Owes Statement", columns, out, info, totals, true, englishHead);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const d = q.data;
  const remaining = d ? Number(d.closing) : 0;
  return (
    <>
      <Heading title={party.name} description={party.phone || ""}>
        <button className="p-button" onClick={onBack}>{t("Back")}</button>
        <button className="p-button" onClick={() => setDialog("owed")}>{t("+ We Owe")}</button>
        <button className="p-button receive" onClick={() => setDialog("paid")}>{t("+ We Paid")}</button>
        <button className="p-button" disabled={!d?.total} onClick={() => window.print()}><Printer size={16} />{t("Print")}</button>
        <button className="p-button" disabled={busy || !d?.total} onClick={() => exportData("pdf")}><Download size={16} />{t("PDF")}</button>
        <button className="p-button" disabled={busy || !d?.total} onClick={() => exportData("xlsx")}><Download size={16} />{t("Excel")}</button>
        {admin && <RemoveParty party={party} remaining={remaining} onGone={onBack} />}
      </Heading>
      <ErrorBox error={error || q.error} retry={q.reload} />
      {d && (
        <div className="p-callout">
          <p>
            {t("We Owe")}: {money(d.total_owed)} · {t("We Paid")}: {money(d.total_paid)}
          </p>
          <p>
            <strong>
              {remaining >= 0 ? t("Still to pay (باقی دینا)") : t("Advance paid (they owe us)")}: {money(Math.abs(remaining))}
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
                  <th>{t("Date")}</th>
                  <th>{t("Reason")}</th>
                  <th>{t("We Owe")}</th>
                  <th>{t("We Paid")}</th>
                  <th>{t("Remaining")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {d.rows.map((r: Row) => (
                  <tr key={r.id} className={r.kind === "paid" ? "recv" : ""}>
                    <td><bdi>{r.entry_date}</bdi></td>
                    <td>{r.description}{r.method && r.method !== "cash" ? ` · ${r.reference}` : ""}</td>
                    <td><bdi>{r.owed ? money(r.owed) : "—"}</bdi></td>
                    <td><bdi>{r.paid ? "− " + money(r.paid) : "—"}</bdi></td>
                    <td><strong><bdi>{money(r.remaining)}</bdi></strong></td>
                    <td>{admin && <button className="p-danger" onClick={() => setCancel(r)}>{t("Cancel wrong entry")}</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No entries yet.</Empty>
        )}
        {d && <Pagination page={page} total={d.total} size={100} onPage={setPage} />}
      </div>
      {dialog && (
        <PartyDialogs
          dialog={{ type: dialog, party }}
          onClose={(changed) => {
            setDialog(null);
            if (changed) q.reload();
          }}
        />
      )}
      {cancel && (
        <CancelEntry
          entry={cancel}
          onClose={(changed) => {
            setCancel(null);
            if (changed) q.reload();
          }}
        />
      )}
    </>
  );
}

function CancelEntry({ entry, onClose }: { entry: Row; onClose: (changed: boolean) => void }) {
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
          try {
            await payablesCommand("entry_reverse", { id: entry.id, reason }, nonce.current);
            onClose(true);
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <p><strong>{entry.description} · {money(entry.owed || entry.paid)}</strong></p>
        <p>{t("The entry is removed from the balance and from profit. A record of the cancellation is kept.")}</p>
        <div className="p-field">
          <label htmlFor="cn-reason">{t("Reason")}</label>
          <input id="cn-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <ErrorBox error={error} />
        <button className="p-button danger" disabled={busy}>{t("Cancel wrong entry")}</button>
      </form>
    </Dialog>
  );
}

function RemoveParty({ party, remaining, onGone }: { party: Row; remaining: number; onGone: () => void }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const nonce = useRef({ delete: newRequestId(), archive: newRequestId() });
  const run = async (mode: "delete" | "archive") => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await payablesCommand("party_remove", { party_id: party.id, mode }, nonce.current[mode]);
      onGone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button className="p-danger" onClick={() => setOpen(true)}>{t("Delete / Hide Person")}</button>
      {open && (
        <Dialog title="Delete / Hide Person" onClose={() => setOpen(false)}>
          <div className="p-form p-pad">
            <p><strong>{party.name}</strong></p>
            <p>
              {t("Delete works only when there are no entries (cancel wrong entries first). Hide removes the person from the list but keeps the balance counted.")}
              {remaining !== 0 && ` ${t("Remaining")}: ${money(Math.abs(remaining))}`}
            </p>
            <ErrorBox error={error} />
            <div className="p-row-actions">
              <button className="p-button danger" disabled={busy} onClick={() => run("delete")}>{t("Delete Person")}</button>
              <button className="p-button primary" disabled={busy} onClick={() => run("archive")}>{t("Hide Person")}</button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
