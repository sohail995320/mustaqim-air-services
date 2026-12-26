import { requestId as newRequestId } from "../../src/platform/request-id";
export * from "/src/platform/api.ts?real";
export const configured = true;
const params = new URLSearchParams(location.search);
if (params.has("qa_role"))
  sessionStorage.setItem("qa_role", params.get("qa_role")!);
const role = sessionStorage.getItem("qa_role") || "super_admin";
export async function qa(path: string, data: unknown = {}) {
  const response = await fetch("/__qa/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-qa-role": role },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}
export const rpc = (name: string, args: unknown = {}) =>
  qa("rpc", { name, args });
export async function command(
  action: string,
  data: unknown,
  request_id = newRequestId(),
) {
  const result = await rpc("agency_command", { action, data, request_id });
  window.dispatchEvent(new Event("agency-data-changed"));
  return result;
}
export const list = (
  resource: string,
  filters: unknown = {},
  page = 1,
  page_size = 25,
) => rpc("agency_list", { resource, filters, page, page_size });
class Query {
  filters: Record<string, unknown> = {};
  one = false;
  constructor(public table: string) {}
  select() {
    return this;
  }
  eq(k: string, v: unknown) {
    this.filters[k] = v;
    return this;
  }
  is(k: string, v: unknown) {
    this.filters[k] = v;
    return this;
  }
  single() {
    this.one = true;
    return this;
  }
  then(resolve: any, reject: any) {
    return qa("select", {
      table: this.table,
      filters: this.filters,
      single: this.one,
    }).then(resolve, reject);
  }
}
export const supabase = {
  from: (table: string) => new Query(table),
  auth: { signOut: async () => {} },
  storage: {
    from: () => {
      throw new Error("Live Storage QA requires provider credentials");
    },
  },
  functions: {
    invoke: async () => ({
      error: new Error("Live Edge Function QA requires provider credentials"),
    }),
  },
};
