import { one } from "@/lib/db";
import { getUser } from "@/lib/auth";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Sert les photos et justificatifs. Photos de profil, d'atelier et de véhicule : publiques (affichées sur le profil).
 * Justificatifs de diplôme : réservés aux utilisateurs connectés.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const f = await one<{ kind: string; mime: string; data: Uint8Array }>(`SELECT kind, mime, data FROM files WHERE id = $1`, [id]);
  if (!f) return new Response("Not found", { status: 404 });
  if (f.kind === "diploma" && !(await getUser())) return new Response("Unauthorized", { status: 401 });
  return new Response(Buffer.from(f.data), {
    headers: {
      "Content-Type": f.mime,
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      // Le fichier vient d'un utilisateur : aucune exécution de script possible.
      "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
      "Cache-Control": f.kind === "diploma" ? "private, no-store" : "public, max-age=86400, immutable",
    },
  });
}
