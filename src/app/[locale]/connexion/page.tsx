import { getDict, isLocale, type Locale } from "@/lib/i18n";
import { PublicHeader } from "@/components/PublicHeader";
import { LoginForm } from "@/components/AuthForms";

export default async function Login({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  const locale: Locale = isLocale(l) ? l : "fr";
  const t = getDict(locale);
  return (
    <div className="pub">
      <PublicHeader locale={locale} />
      <div className="auth">
        <h1 style={{ marginBottom: 16 }}>{t.auth.loginTitle}</h1>
        <LoginForm locale={locale} t={t} />
      </div>
    </div>
  );
}
