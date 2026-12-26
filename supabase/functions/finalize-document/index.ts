import { context, serve } from "../_shared/http.ts";
import { inspectDocument } from "../_shared/file-validation.ts";
serve(async (req) => {
  const { user, userClient, admin } = await context(req);
  const { id } = await req.json();
  const { data: doc, error } = await userClient
    .from("documents")
    .select("*")
    .eq("id", id)
    .single();
  if (
    error ||
    !doc ||
    doc.uploader_id !== user.id ||
    doc.status !== "uploading"
  )
    throw new Error("Upload unavailable");
  const { data: file, error: downloadError } = await userClient.storage
    .from("customer-documents")
    .download(doc.path);
  if (downloadError || !file) throw new Error("Upload missing");
  const info = await inspectDocument(new Uint8Array(await file.arrayBuffer()));
  const { error: finalError } = await admin.rpc("internal_finalize_document", {
    p_actor: user.id,
    p_id: id,
    p_sha256: info.sha256,
    p_size: info.size,
    p_mime: info.mime,
  });
  if (finalError)
    throw new Error(
      "File verification failed. Retry with the original supported file.",
    );
  return { status: "pending" };
});
