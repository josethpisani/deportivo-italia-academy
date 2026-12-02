import sharp from "sharp";

export async function newsWebp(dataUrl, { normalize = false } = {}) {
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) throw new Error("Formato de imagen inválido");
  const bytes = Buffer.from(match[2], "base64");
  const image = sharp(bytes, { limitInputPixels: 28_000_000 });
  const { format, width, height } = await image.metadata();
  if (format !== match[1]) throw new Error("Formato de imagen inválido");
  if (!normalize && format === "webp" && Math.max(width, height) <= 960) return bytes;
  return image.rotate().resize(960, 960, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
}
