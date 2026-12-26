import { requestId as newRequestId } from "./request-id";
import { createClient } from "@supabase/supabase-js";
// Dynamic resource payloads are validated by the database command allowlist.
export type Row = Record<string, any>;
export type ListResult = { rows: Row[]; total: number };
const url = import.meta.env.VITE_SUPABASE_URL || "",
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";
export const configured = !!url && !!key;
export const supabase = configured
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
export async function rpc<T = Row>(name: string, args: Row = {}): Promise<T> {
  if (!supabase)
    throw new Error(
      "Backend setup required. Contact the agency to book through WhatsApp.",
    );
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}
export async function command(
  action: string,
  data: Row,
  requestId: string = newRequestId(),
): Promise<Row> {
  const result = await rpc("agency_command", {
    action,
    data,
    request_id: requestId,
  });
  window.dispatchEvent(new Event("agency-data-changed"));
  return result;
}
export const list = (
  resource: string,
  filters: Row = {},
  page = 1,
  pageSize = 25,
) =>
  rpc<ListResult>("agency_list", {
    resource,
    filters,
    page,
    page_size: pageSize,
  });
export const roles = {
  operations: ["super_admin", "admin", "booking_staff"],
  finance: ["super_admin", "admin", "accounts_staff"],
  admin: ["super_admin", "admin"],
  documents: ["super_admin", "admin", "booking_staff", "visa_staff"],
};
export const methods = [
  "cash",
  "bank_transfer",
  "jazzcash",
  "easypaisa",
  "card",
];
export const bookingStatuses = [
  "inquiry",
  "pending",
  "confirmed",
  "processing",
  "documents_required",
  "ready",
  "completed",
  "cancelled",
];
export const preparationStatuses = [
  "pending",
  "in_preparation",
  "ready_to_print",
  "printed",
  "issued",
];
export { money, minor, datePK, localDateTime, title } from "./money.ts";
import { datePK } from "./money.ts";
export function paymentStatus(b: Row) {
  if (b.refunded > 0)
    return b.balance === 0 ? "refunded" : "partially_refunded";
  if (!b.invoice_number) return "not_invoiced";
  if (b.balance <= 0) return "paid";
  if (b.due_date && b.due_date < datePK()) return "overdue";
  return b.paid > 0 ? "partially_paid" : "unpaid";
}

/** Commands for "agency owes someone" (payables). Same retry-safe request id rule as command(). */
export async function payablesCommand(
  action: string,
  data: Row,
  requestId: string = newRequestId(),
): Promise<Row> {
  const result = await rpc("payables_command", {
    action,
    data,
    request_id: requestId,
  });
  window.dispatchEvent(new Event("agency-data-changed"));
  return result;
}
