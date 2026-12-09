import { Logo } from "./Logo";
import { LangSwitch } from "./LangSwitch";
import { getDict, type Locale } from "@/lib/i18n";

export function PublicHeader({ locale }: { locale: Locale }) {
  return (
    <header className="app">
      <div className="hd">
        <Logo href={`/${locale}`} />
        <div className="end"><LangSwitch locale={locale} label={getDict(locale).common.language} /></div>
      </div>
    </header>
  );
}
