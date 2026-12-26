import { useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Download } from "lucide-react";
import { useLanguage } from "../lib/language";
import { command, list, roles, title, type Row } from "./api";
import { useAuth } from "./auth";
import { useQuery } from "./useQuery";
import { ReceiveMoneyButton } from "./ReceiveMoney";
import CustomerRemoveDialog from "./CustomerRemoveDialog";
import BookingDeleteDialog from "./BookingDeleteDialog";
import { resources, f } from "./resources";
import {
  Heading,
  Loading,
  ErrorBox,
  Empty,
  Cell,
  Pagination,
  Dialog,
  Form,
} from "./UI";
export default function ResourcePage({
  resource,
  departures = false,
}: {
  resource: string;
  departures?: boolean;
}) {
  const { t } = useLanguage();
  const { profile } = useAuth();
  const config = resources[resource];
  const [search, setSearch] = useState(""),
    [query, setQuery] = useState(""),
    [status, setStatus] = useState(""),
    [page, setPage] = useState(1),
    [range, setRange] = useState("7"),
    [editing, setEditing] = useState<Row | null>(null),
    [operation, setOperation] = useState(""),
    [archived, setArchived] = useState(false),
    [removing, setRemoving] = useState<Row | null>(null),
    [removingBooking, setRemovingBooking] = useState<Row | null>(null),
    [error, setError] = useState("");
  const filters: Row = { search: query, status };
  if (resource === "customers" && archived) filters.archived = "true";
  if (departures) {
    filters.departures = "true";
    const now = new Date();
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Karachi",
    }).format(now);
    if (range === "overdue") {
      filters.to = new Date(new Date(today).getTime() - 86400000)
        .toISOString()
        .slice(0, 10);
    } else {
      filters.from =
        range === "tomorrow"
          ? new Date(new Date(today).getTime() + 86400000)
              .toISOString()
              .slice(0, 10)
          : today;
      filters.to = new Date(
        new Date(today).getTime() +
          (range === "tomorrow" ? 1 : Number(range)) * 86400000,
      )
        .toISOString()
        .slice(0, 10);
    }
  }
  const q = useQuery(
    () => list(resource, filters, page),
    [resource, filters, page],
  );
  const canEdit = !!profile && !!config.canEdit?.includes(profile.role);
  const refresh = () => {
    q.reload();
    setEditing(null);
    setOperation("");
  };
  const doAction = async (fn: () => Promise<unknown>) => {
    setError("");
    try {
      await fn();
      q.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const columns = departures
    ? [
        "number",
        "customer_name",
        "service_name",
        "destination",
        "departure_at",
        "days_remaining",
        "urgency",
        "preparation",
      ]
    : config.columns;
  return (
    <>
      <Heading
        title={departures ? "Upcoming Departures" : config.title}
        description={
          departures ? "Ticket / Travel Documents Need Preparation" : undefined
        }
      >
        {resource === "bookings" &&
          !departures &&
          (roles.operations.includes(profile?.role) ||
            profile?.role === "customer") && (
            <Link className="p-button primary" to="/portal/bookings/new">
              <Plus size={18} />
              {profile?.role === "customer" ? t("New booking") : t("New Ticket")}
            </Link>
          )}
        {resource === "payments" && <ReceiveMoneyButton onDone={q.reload} />}
        {resource === "customers" && roles.admin.includes(profile?.role) && (
          <label className="p-check">
            <input
              type="checkbox"
              checked={archived}
              onChange={(e) => {
                setPage(1);
                setArchived(e.target.checked);
              }}
            />
            {t("Show archived customers")}
          </label>
        )}
        {canEdit && resource !== "reviews" && (
          <button
            className="p-button primary"
            onClick={() => {
              setOperation("edit");
              setEditing(config.initial || {});
            }}
          >
            <Plus size={18} />
            {t("Add new")}
          </button>
        )}
      </Heading>
      <div className="p-card">
        <form
          className="p-filters"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setQuery(search);
          }}
        >
          <div className="p-search">
            <Search size={17} />
            <input
              aria-label={t("Search")}
              placeholder={t("Search records…")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button>{t("Search")}</button>
          </div>
          {["bookings", "documents", "refunds"].includes(resource) && (
            <select
              aria-label={t("Status")}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{t("All statuses")}</option>
              {(resource === "bookings"
                ? [
                    "inquiry",
                    "pending",
                    "confirmed",
                    "processing",
                    "documents_required",
                    "ready",
                    "completed",
                    "cancelled",
                  ]
                : resource === "documents"
                  ? ["uploading", "pending", "approved", "rejected"]
                  : [
                      "requested",
                      "approved",
                      "processing",
                      "completed",
                      "rejected",
                    ]
              ).map((v) => (
                <option key={v} value={v}>
                  {t(title(v))}
                </option>
              ))}
            </select>
          )}
          {departures && (
            <select
              aria-label={t("Departure range")}
              value={range}
              onChange={(e) => {
                setRange(e.target.value);
                setPage(1);
              }}
            >
              {[
                ["7", "Next 7 days"],
                ["3", "Next 3 days"],
                ["tomorrow", "Tomorrow"],
                ["0", "Today"],
                ["overdue", "Overdue"],
              ].map(([v, l]) => (
                <option key={v} value={v}>
                  {t(l)}
                </option>
              ))}
            </select>
          )}
          <button type="button" onClick={q.reload}>
            {t("Refresh")}
          </button>
        </form>
        <ErrorBox error={q.error || error} retry={q.reload} />
        {q.loading ? (
          <Loading />
        ) : !q.data?.rows.length ? (
          <Empty />
        ) : (
          <div className="p-table-wrap">
            <table>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c}>{t(title(c))}</th>
                  ))}
                  <th>{t("Actions")}</th>
                </tr>
              </thead>
              <tbody>
                {q.data.rows.map((row) => (
                  <tr key={row.id}>
                    {columns.map((c) => (
                      <td key={c}>
                        <Cell name={c} value={row[c]} />
                      </td>
                    ))}
                    <td>
                      <div className="p-row-actions">
                        {resource === "bookings" ? (
                          <Link to={`/portal/bookings/${row.id}`}>
                            {t("View booking")}
                          </Link>
                        ) : (
                          row.booking_id && (
                            <Link to={`/portal/bookings/${row.booking_id}`}>
                              {t("View booking")}
                            </Link>
                          )
                        )}
                        {canEdit &&
                          !["expenses", "staff"].includes(resource) && (
                            <button
                              onClick={() => {
                                setOperation("edit");
                                setEditing(row);
                              }}
                            >
                              {t("Edit")}
                            </button>
                          )}
                        {canEdit && resource === "staff" && (
                          <button
                            onClick={() => {
                              setOperation("edit");
                              setEditing(row);
                            }}
                          >
                            {t("Manage access")}
                          </button>
                        )}
                        {resource === "customers" &&
                          roles.finance.includes(profile?.role) && (
                            <Link to={`/portal/statement?customer=${row.id}`}>
                              {t("Khata / Statement")}
                            </Link>
                          )}
                        {resource === "bookings" &&
                          !departures &&
                          roles.admin.includes(profile?.role) && (
                            <button className="p-danger" onClick={() => setRemovingBooking(row)}>
                              {t("Delete Booking")}
                            </button>
                          )}
                        {resource === "customers" && !row.archived_at && (
                          <ReceiveMoneyButton
                            customerId={row.id}
                            onDone={q.reload}
                            className="p-button receive small"
                          />
                        )}
                        {resource === "customers" &&
                          roles.admin.includes(profile?.role) &&
                          (row.archived_at ? (
                            <button
                              onClick={async () => {
                                try {
                                  await command("customer_delete_or_archive", {
                                    customer_id: row.id,
                                    mode: "restore",
                                  });
                                  q.reload();
                                } catch (e) {
                                  setError((e as Error).message);
                                }
                              }}
                            >
                              {t("Restore customer")}
                            </button>
                          ) : (
                            <button className="p-danger" onClick={() => setRemoving(row)}>
                              {t("Delete Customer")}
                            </button>
                          ))}
                        {resource === "expenses" &&
                          !row.reversed_at &&
                          roles.admin.includes(profile?.role) && (
                            <button
                              onClick={() => {
                                setOperation("expense_reverse");
                                setEditing(row);
                              }}
                            >
                              {t("Reverse")}
                            </button>
                          )}
                        {resource === "documents" && (
                          <>
                            <button
                              onClick={() =>
                                doAction(async () => {
                                  const { openDocument } =
                                    await import("./documents");
                                  await openDocument(row);
                                })
                              }
                            >
                              <Download size={15} />
                              {t("Download")}
                            </button>
                            {roles.documents.includes(profile?.role) &&
                              row.status !== "uploading" && (
                                <button
                                  onClick={() => {
                                    setOperation("document_review");
                                    setEditing(row);
                                  }}
                                >
                                  {t("Review")}
                                </button>
                              )}
                            {roles.admin.includes(profile?.role) && (
                              <button
                                onClick={() => {
                                  setOperation("document_archive");
                                  setEditing(row);
                                }}
                              >
                                {t("Archive")}
                              </button>
                            )}
                          </>
                        )}
                        {resource === "audit" && (
                          <button
                            onClick={() => {
                              setOperation("audit_view");
                              setEditing(row);
                            }}
                          >
                            {t("View details")}
                          </button>
                        )}
                        {resource === "notifications" && !row.read_at && (
                          <button
                            onClick={() =>
                              doAction(() =>
                                command("notification_read", { id: row.id }),
                              )
                            }
                          >
                            {t("Mark as read")}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {q.data && (
          <Pagination page={page} total={q.data.total} onPage={setPage} />
        )}
      </div>
      {removingBooking && (
        <BookingDeleteDialog
          booking={removingBooking}
          onClose={(gone) => {
            setRemovingBooking(null);
            if (gone) q.reload();
          }}
        />
      )}
      {removing && (
        <CustomerRemoveDialog
          customer={removing}
          onClose={(changed) => {
            setRemoving(null);
            if (changed) q.reload();
          }}
        />
      )}
      {editing && (
        <Dialog
          title={operation === "edit" ? config.title : title(operation)}
          onClose={() => setEditing(null)}
        >
          {operation === "audit_view" ? (
            <div className="p-pad">
              <p>
                {editing.action} · {editing.created_at}
              </p>
              <p>
                {t("Actor")}: {editing.actor_id}
              </p>
              <h3>{t("Before")}</h3>
              <pre className="p-audit-json">
                {JSON.stringify(editing.before_data, null, 2)}
              </pre>
              <h3>{t("After")}</h3>
              <pre className="p-audit-json">
                {JSON.stringify(editing.after_data, null, 2)}
              </pre>
            </div>
          ) : (
            <Form
              initial={editing}
              fields={
                operation === "edit"
                  ? config.fields!
                  : operation === "document_review"
                    ? [
                        f("status", "Review decision", "select", true, {
                          options: ["approved", "rejected"],
                        }),
                        f("reason", "Rejection reason", "textarea"),
                      ]
                    : [f("reason", "Reason", "textarea", true)]
              }
              onSubmit={(data, nonce) =>
                command(
                  operation === "edit" ? config.action! : operation,
                  data,
                  nonce,
                )
              }
              onDone={refresh}
            />
          )}
        </Dialog>
      )}
    </>
  );
}
