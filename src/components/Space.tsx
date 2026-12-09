"use client";
import { usePathname } from "next/navigation";
import type { PartKind } from "@/components/home/Parts";
import { PartArt } from "@/components/home/Parts";

/* Identité visuelle de chaque espace : une couleur d'accent, une ambiance (motif), une icône et une pièce.
   La couleur est posée par [data-space] dans globals.css ; le jaune Sellekha reste celui du logo. */
export type SpaceKind = "client" | "pro" | "magasin" | "livreur";

const ICON: Record<SpaceKind, string> = {
  // Client : voiture
  client: "M5 16h14M3 16v-3l2-5h14l2 5v3h-2M5 16H3M7.5 18.5a1.5 1.5 0 1 0 0-.1M16.5 18.5a1.5 1.5 0 1 0 0-.1M6 11h12",
  // Mécanicien : clé
  pro: "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z",
  // Magasin : boutique
  magasin: "M4 10V20h16V10M3 10l2-6h14l2 6zM9 20v-6h6v6",
  // Livreur : camion
  livreur: "M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.1M17 19a2 2 0 1 0 0-.1",
};
const PART: Record<SpaceKind, PartKind> = { client: "disc", pro: "turbo", magasin: "filter", livreur: "battery" };

export function SpaceIcon({ space, size = 18 }: { space: SpaceKind; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d={ICON[space]} />
    </svg>
  );
}

/** Petite étiquette de rôle dans l'en-tête. */
export function SpaceChip({ space, label }: { space: SpaceKind; label: string }) {
  return <span className="schip"><SpaceIcon space={space} size={15} /><span>{label}</span></span>;
}

/** Bandeau d'accueil de l'espace : affiché seulement sur la page d'accueil de l'espace (base). */
export function SpaceBand({ space, base, hello, name, tag }: { space: SpaceKind; base: string; hello: string; name: string; tag: string }) {
  const path = (usePathname() || "").replace(/\/$/, "");
  if (path !== base) return null;
  return (
    <section className="sband" aria-label={name}>
      <div className="sband-in">
        <div className="sband-txt">
          <span className="sband-kick"><SpaceIcon space={space} size={16} />{name}</span>
          <p className="sband-h">{hello}</p>
          <p>{tag}</p>
        </div>
        <div className="sband-art" aria-hidden="true"><PartArt kind={PART[space]} uid={`sb-${space}`} /></div>
      </div>
      {space === "livreur" && <div className="sband-road" aria-hidden="true" />}
    </section>
  );
}
