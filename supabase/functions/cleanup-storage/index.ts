import { context, serve } from "../_shared/http.ts";
serve(async (req) => {
  const { user, admin } = await context(req);
  const { confirm } = await req.json();
  const { data: rows, error } = await admin.rpc("internal_cleanup", {
    p_actor: user.id,
    p_claim: confirm === true,
  });
  if (error) throw new Error(error.message);
  if (confirm !== true) return { dry_run: true, eligible: rows };
  const deleted: string[] = [],
    failed: string[] = [];
  for (const row of rows) {
    const { error: removeError } = await admin.storage
      .from("customer-documents")
      .remove([row.path]);
    if (removeError) {
      failed.push(row.id);
      continue;
    }
    const { error: markError } = await admin.rpc("internal_mark_purged", {
      p_actor: user.id,
      p_id: row.id,
    });
    (markError ? failed : deleted).push(row.id);
  }
  return { deleted, failed };
});
