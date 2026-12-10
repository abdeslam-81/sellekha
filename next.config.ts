import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self)" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
];

const nextConfig: NextConfig = {
  // PGlite (PostgreSQL en WebAssembly) doit rester côté serveur Node, pas dans le bundle.
  serverExternalPackages: ["@electric-sql/pglite"],
  poweredByHeader: false,
  // En ligne, les fichiers SQL de migration doivent être embarqués avec le serveur.
  outputFileTracingIncludes: { "/**": ["./db/migrations/**"] },
  // Voir le site depuis un téléphone sur le même Wi-Fi (adresse locale du PC).
  allowedDevOrigins: ["192.168.1.7", "192.168.1.*"],
  // Photos et diplômes envoyés depuis le téléphone (8 Mo max par fichier, vérifié côté serveur).
  experimental: { serverActions: { bodySizeLimit: "9mb" } },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
