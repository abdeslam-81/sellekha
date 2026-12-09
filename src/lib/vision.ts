import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

/** Ce que l'IA renvoie après avoir regardé la photo d'une pièce. */
const PartGuess = z.object({
  is_auto_part: z.boolean(),
  part_name_fr: z.string(),
  search_keywords: z.string(),
  part_number: z.string(),
  vehicle_hint: z.string(),
});
export type PartGuess = z.infer<typeof PartGuess>;

/** La recherche par photo n'est active que si une clé API Claude est configurée dans .env.local. */
export const visionEnabled = () => !!process.env.ANTHROPIC_API_KEY;

/**
 * Identifie une pièce auto à partir d'une photo (déjà ré-encodée en WebP côté serveur).
 * Renvoie null si l'IA n'est pas configurée, refuse, ou ne reconnaît pas de pièce.
 */
export async function identifyPart(webp: Buffer): Promise<PartGuess | null> {
  if (!visionEnabled()) return null;
  const client = new Anthropic();
  try {
    const res = await client.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 2000,
      output_config: { effort: "low", format: zodOutputFormat(PartGuess) },
      system:
        "Tu aides un site algérien de pièces détachées auto. On te montre la photo d'une pièce. " +
        "Identifie la pièce. part_name_fr : son nom courant en français (ex. « Compresseur de climatisation »). " +
        "search_keywords : 1 à 4 mots-clés français simples pour chercher dans un stock (ex. « compresseur clim »), sans marque de voiture inventée. " +
        "part_number : la référence lisible sur la pièce si elle est visible, sinon chaîne vide. " +
        "vehicle_hint : marque/modèle seulement si c'est clairement visible, sinon chaîne vide. " +
        "Si la photo ne montre pas une pièce automobile, is_auto_part = false.",
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: "image/webp", data: webp.toString("base64") } },
          { type: "text", text: "Quelle est cette pièce ?" },
        ],
      }],
    });
    if (res.stop_reason === "refusal") return null;
    const g = res.parsed_output;
    return g && g.is_auto_part ? g : null;
  } catch (e) {
    console.error("identifyPart", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
    return null;
  }
}
