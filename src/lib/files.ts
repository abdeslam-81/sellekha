import "server-only";
import sharp from "sharp";

export const MAX_UPLOAD = 8 * 1024 * 1024;
export type FileKind = "avatar" | "photo" | "diploma" | "vehicle";

const isJpeg = (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
const isPng = (b: Uint8Array) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const isWebp = (b: Uint8Array) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
const isPdf = (b: Uint8Array) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d;

/**
 * Vérifie un fichier envoyé (type réel lu dans les premiers octets, pas l'extension) et le prépare :
 * les images sont redimensionnées et ré-encodées en WebP, ce qui supprime les métadonnées (position GPS du téléphone…).
 * Les PDF ne sont acceptés que pour les justificatifs de diplôme.
 */
export async function prepareUpload(file: FormDataEntryValue | null, kind: FileKind): Promise<{ mime: "image/webp" | "application/pdf"; data: Buffer } | null> {
  if (!file || typeof file === "string" || file.size === 0 || file.size > MAX_UPLOAD) return null;
  const buf = Buffer.from(await file.arrayBuffer());
  if (isPdf(buf)) return kind === "diploma" ? { mime: "application/pdf", data: buf } : null;
  if (!isJpeg(buf) && !isPng(buf) && !isWebp(buf)) return null;
  try {
    let img = sharp(buf, { limitInputPixels: 50_000_000 }).rotate();
    img = kind === "avatar"
      ? img.resize(512, 512, { fit: "cover", position: "attention" })
      : img.resize(kind === "diploma" ? 2000 : 1600, kind === "diploma" ? 2000 : 1600, { fit: "inside", withoutEnlargement: true });
    return { mime: "image/webp", data: await img.webp({ quality: kind === "avatar" ? 85 : 80 }).toBuffer() };
  } catch {
    return null;
  }
}
