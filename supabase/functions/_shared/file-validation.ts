export async function inspectDocument(bytes: Uint8Array) {
  if (bytes.length < 4 || bytes.length > 5 * 1024 * 1024)
    throw new Error("File must be between 4 bytes and 5 MB");
  const head = new TextDecoder("latin1").decode(bytes.slice(0, 16));
  let mime: string;
  if (head.startsWith("%PDF-")) mime = "application/pdf";
  else if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
    mime = "image/jpeg";
  else if (bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10")
    mime = "image/png";
  else if (head.startsWith("RIFF") && head.slice(8, 12) === "WEBP")
    mime = "image/webp";
  else throw new Error("Only PDF, JPEG, PNG and WebP files are allowed");
  const sha256 = Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", bytes as BufferSource),
    ),
  )
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
  return { mime, size: bytes.length, sha256 };
}
