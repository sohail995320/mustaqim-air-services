// Trusted administrator computer only. Never import this file into frontend code.
import { createClient } from "@supabase/supabase-js";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
const [mode, directory] = process.argv.slice(2);
if (!["backup", "restore"].includes(mode) || !directory)
  throw new Error("Usage: node scripts/storage-backup.mjs backup|restore PATH");
const endpoint = process.env.SUPABASE_URL,
  secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!endpoint || !secret)
  throw new Error(
    "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the terminal session. Never use VITE_ for this secret.",
  );
const client = createClient(endpoint, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const root = path.resolve(directory),
  manifestPath = path.join(root, "storage-manifest.json");
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const safePath = (bucket, name) => {
  if (
    !["customer-documents", "agency-media"].includes(bucket) ||
    name.split("/").some((x) => !x || x === ".." || x === ".") ||
    path.isAbsolute(name) ||
    name.includes("\\")
  )
    throw new Error("Unsafe storage path");
  return path.join(root, "files", bucket, name);
};
if (mode === "backup") {
  await mkdir(root, { recursive: true });
  const manifest = {
    source: new URL(endpoint).origin,
    createdAt: new Date().toISOString(),
    files: [],
  };
  let previous = { files: [] };
  try {
    previous = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch {}
  if (previous.source && previous.source !== manifest.source)
    throw new Error("Use a separate backup directory for each project");
  async function walk(bucket, prefix = "") {
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await client.storage
        .from(bucket)
        .list(prefix, {
          limit: 100,
          offset,
          sortBy: { column: "name", order: "asc" },
        });
      if (error) throw error;
      for (const item of data) {
        const name = prefix ? prefix + "/" + item.name : item.name;
        if (!item.id) {
          await walk(bucket, name);
          continue;
        }
        const file = safePath(bucket, name),
          prior = previous.files.find(
            (x) =>
              x.bucket === bucket &&
              x.name === name &&
              x.updatedAt === item.updated_at,
          );
        let bytes;
        if (prior) {
          try {
            const saved = await readFile(file);
            if (hash(saved) === prior.sha256) bytes = saved;
          } catch {}
        }
        if (!bytes) {
          const { data: blob, error } = await client.storage
            .from(bucket)
            .download(name);
          if (error) throw error;
          bytes = Buffer.from(await blob.arrayBuffer());
          await mkdir(path.dirname(file), { recursive: true });
          await writeFile(file, bytes, { mode: 0o600 });
        }
        manifest.files.push({
          bucket,
          name,
          mime: item.metadata?.mimetype || "application/octet-stream",
          size: bytes.length,
          sha256: hash(bytes),
          updatedAt: item.updated_at,
        });
      }
      if (data.length < 100) break;
    }
  }
  for (const bucket of ["customer-documents", "agency-media"])
    await walk(bucket);
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2), {
    mode: 0o600,
  });
  console.log(
    `Backed up ${manifest.files.length} files. Encrypt and copy this directory to separate storage.`,
  );
} else {
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const target = new URL(endpoint).origin;
  if (
    target === manifest.source ||
    process.env.RESTORE_CONFIRM_NEW_PROJECT !== new URL(endpoint).hostname
  )
    throw new Error(
      "Restore only into a NEW test/recovery project. Set RESTORE_CONFIRM_NEW_PROJECT to its exact hostname after reviewing the target.",
    );
  for (const entry of manifest.files) {
    const bytes = await readFile(safePath(entry.bucket, entry.name));
    if (bytes.length !== entry.size || hash(bytes) !== entry.sha256)
      throw new Error("Backup checksum mismatch: " + entry.name);
    const { error } = await client.storage
      .from(entry.bucket)
      .upload(entry.name, bytes, {
        contentType: entry.mime,
        upsert: true,
        cacheControl: entry.bucket === "customer-documents" ? "0" : "31536000",
      });
    if (error) throw error;
    const { data: check, error: downloadError } = await client.storage
      .from(entry.bucket)
      .download(entry.name);
    if (
      downloadError ||
      hash(Buffer.from(await check.arrayBuffer())) !== entry.sha256
    )
      throw new Error("Restore verification failed: " + entry.name);
  }
  console.log(
    `Restored and verified ${manifest.files.length} files. Complete database, permissions and application acceptance before cutover.`,
  );
}
