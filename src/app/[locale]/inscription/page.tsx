import { getDict, isLocale, type Locale } from "@/lib/i18n";
import { PublicHeader } from "@/components/PublicHeader";
import { RegisterForm } from "@/components/AuthForms";

export default async function Register({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ role?: string }> }) {
  const { locale: l } = await params;
  const { role } = await searchParams;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  const initialRole = ["magasin", "pro", "client", "livreur"].includes(role ?? "") ? role! : "magasin";
  return (
    <div className="pub">
      <PublicHeader locale={locale} />
      <div className="auth">
        <h1 style={{ marginBottom: 16 }}>{t.auth.registerTitle}</h1>
        <RegisterForm locale={locale} t={t} initialRole={initialRole} />
      </div>
    </div>
  );
}
