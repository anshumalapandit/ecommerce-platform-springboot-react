// Convert browser-supported product photos before upload. The API still validates
// the resulting JPEG and stores it durably in PostgreSQL.
export const PRODUCT_IMAGE_ACCEPT = ".jpg,.jpeg,.png,.webp,.avif,image/jpeg,image/png,image/webp,image/avif";
export const PRODUCT_IMAGE_MAX_BYTES = 20 * 1024 * 1024;
export const PRODUCT_IMAGE_HELP = "JPEG, PNG, WebP or AVIF, up to 20 MB. Automatically resized.";

export function detectProductImageType(bytes) {
  const ascii = (offset, length) =>
    String.fromCharCode(...bytes.subarray(offset, offset + length));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)) return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image/webp";
  // AVIF is an ISO-BMFF image with an avif/avis major or compatible brand.
  if (bytes.length >= 16 && ascii(4, 4) === "ftyp") {
    const length = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0);
    for (let offset = 8; offset + 4 <= Math.min(length, bytes.length); offset += 4) {
      if (offset === 12) continue; // minor version, not a brand.
      if (["avif", "avis"].includes(ascii(offset, 4))) return "image/avif";
    }
  }
  return null;
}

export async function prepareProductImage(file) {
  if (!file || file.size === 0 || file.size > PRODUCT_IMAGE_MAX_BYTES) {
    throw new Error("Choose an image up to 20 MB.");
  }
  const header = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const type = detectProductImageType(header);
  if (!type) throw new Error("Choose a valid JPEG, PNG, WebP or AVIF image.");

  // Rebuild the Blob using its real format, not its extension or reported MIME.
  const url = URL.createObjectURL(new Blob([file], { type }));
  try {
    const image = new Image();
    image.src = url;
    try { await image.decode(); }
    catch { throw new Error("This image cannot be decoded. Choose another photo."); }

    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (!width || !height || width * height > 80_000_000) {
      throw new Error("This photo is too large to process safely. Choose a smaller photo.");
    }
    const scale = Math.min(1, 1200 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser cannot prepare this image.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.88, 0.75, 0.6]) {
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob?.type === "image/jpeg" && blob.size <= 2_000_000) {
        return new File([blob], "product.jpg", { type: "image/jpeg" });
      }
    }
    throw new Error("This photo could not be compressed. Choose another photo.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
