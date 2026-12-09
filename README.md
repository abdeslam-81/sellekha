# Sellekha

Plateforme des pièces détachées auto en Algérie : magasins (B2C / B2B), mécaniciens, livreurs et clients.
Phase 1 : **gestion de magasin** (gratuite).

## Lancer le site sur le PC

```powershell
cd C:\Users\HP\business\sellekha
npm run dev
```

Puis ouvrir http://localhost:3000 dans le navigateur.
Le compte de démonstration (e-mail et mot de passe) est dans le fichier `.env.local`.

## Ce qu'il y a dedans

| Partie | Où |
| --- | --- |
| Pages (Next.js, App Router) | `src/app/[locale]/…` (fr, ar en RTL, en) |
| Textes des 3 langues | `src/lib/dict/fr.ts`, `ar.ts`, `en.ts` |
| Base de données (PostgreSQL) | schéma : `db/migrations/*.sql` ; accès : `src/lib/db.ts` |
| Comptes, sessions, rôles | `src/lib/auth.ts`, `src/app/actions/auth.ts` |
| Gestion magasin | `src/app/[locale]/magasin/…`, `src/app/actions/shop.ts` |
| PWA (installable) | `src/app/manifest.ts`, `public/sw.js`, `public/icons/` |

Écrans du magasin : Tableau, Stock (fiche pièce + véhicules compatibles + export CSV), Caisse B2C/B2B,
Mouvements (entrée, sortie, transfert, inventaire), Fournisseurs (bon de commande), Magasins (multi-magasins).

## Base de données

En local, la base est **PGlite** : un vrai PostgreSQL qui tourne dans le projet, sans rien installer.
Les données sont dans `data/pglite` (à ne pas partager). Pour repartir de zéro : arrêter le site et supprimer le dossier `data`.
Pour la mise en ligne, on branchera Supabase (PostgreSQL hébergé) : même SQL, seul `src/lib/db.ts` change.

## Sécurité

- Mots de passe hachés (bcrypt, coût 12), jamais stockés en clair.
- Sessions : jeton aléatoire dans un cookie `httpOnly` ; la base ne garde que son empreinte SHA-256.
- Connexion limitée à 5 essais / 15 min par e-mail.
- Chaque requête est limitée à l'entreprise de l'utilisateur connecté et à son rôle.
- Entrées validées (zod), en-têtes de sécurité HTTP, export CSV protégé contre les formules Excel.

## Freemium

- `magasin` : gratuit, sans limite.
- `client`, `pro`, `livreur` : 3 mois d'essai (table `subscriptions`), puis abonnement mensuel via Slick Pay (phase suivante).
