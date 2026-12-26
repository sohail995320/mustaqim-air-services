import { supabase, command, type Row } from "./api";
import { inspectDocument } from "../../supabase/functions/_shared/file-validation";
export async function optimizeImage(
  file: File,
  max = 2200,
  quality = 0.86,
): Promise<File> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    return file;
  if (file.size > 15 * 1024 * 1024)
    throw new Error("Choose an image below 15 MB before optimization");
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Image processing unavailable");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Image processing failed"))),
      "image/webp",
      quality,
    ),
  );
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", {
    type: "image/webp",
  });
}
export async function uploadDocument(
  bookingId: string,
  file: File,
  kind: string,
  expiry: string,
  nonce: string,
) {
  if (!supabase) throw new Error("Backend setup required");
  const optimized = await optimizeImage(file);
  const info = await inspectDocument(
    new Uint8Array(await optimized.arrayBuffer()),
  );
  const doc = await command(
    "document_reserve",
    {
      booking_id: bookingId,
      kind,
      expiry_date: expiry,
      original_name: optimized.name,
      mime: info.mime,
      size_bytes: info.size,
      sha256: info.sha256,
    },
    nonce,
  );
  if (doc.status !== "uploading") return doc;
  const { error } = await supabase.storage
    .from("customer-documents")
    .upload(doc.path, optimized, {
      upsert: false,
      contentType: info.mime,
      cacheControl: "0",
    });
  if (error && !/already exists|duplicate/i.test(error.message)) throw error;
  const result = await supabase.functions.invoke("finalize-document", {
    body: { id: doc.id },
  });
  if (result.error)
    throw new Error(
      "Upload saved but verification is incomplete. Retry the same file; it will not be duplicated.",
    );
  return doc;
}
export async function openDocument(doc: Row) {
  if (!supabase) throw new Error("Backend setup required");
  const win = window.open("about:blank", "_blank");
  if (win) win.opener = null;
  const { data, error } = await supabase.storage
    .from("customer-documents")
    .createSignedUrl(doc.path, 60, { download: doc.original_name });
  if (error) {
    win?.close();
    throw error;
  }
  if (win) win.location.href = data.signedUrl;
  else throw new Error("Allow downloads/popups for this site and retry.");
}
export async function uploadMedia(file: File) {
  if (!supabase) throw new Error("Backend setup required");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Choose a JPEG, PNG or WebP image");
  const img = await optimizeImage(file, 1600, 0.82);
  if (img.size > 2 * 1024 * 1024)
    throw new Error("Image must be under 2 MB after optimization");
  const info = await inspectDocument(new Uint8Array(await img.arrayBuffer()));
  const path = info.sha256 + ".webp";
  const { error } = await supabase.storage
    .from("agency-media")
    .upload(path, img, {
      upsert: false,
      contentType: "image/webp",
      cacheControl: "31536000",
    });
  if (error && !/already exists|duplicate/i.test(error.message)) throw error;
  return supabase.storage.from("agency-media").getPublicUrl(path).data
    .publicUrl;
}
