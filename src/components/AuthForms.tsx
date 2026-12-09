"use client";
import { useActionState, useState } from "react";
import { login, register, type FormState } from "@/app/actions/auth";
import type { Dict, Locale } from "@/lib/i18n";

export function LoginForm({ locale, t }: { locale: Locale; t: Dict }) {
  const [st, action, pending] = useActionState<FormState, FormData>(login, {});
  return (
    <form action={action} className="card">
      {st.error && <p className="alert" role="alert">{st.error}</p>}
      <input type="hidden" name="locale" value={locale} />
      <div className="fg">
        <label className="full">{t.auth.email}<input name="email" type="email" autoComplete="email" required defaultValue={st.fields?.email} dir="ltr" /></label>
        <label className="full">{t.auth.password}<input name="password" type="password" autoComplete="current-password" required /></label>
      </div>
      <button className="btn y w" disabled={pending}>{t.auth.submitLogin}</button>
      <p className="sub">{t.auth.noAccount} <a href={`/${locale}/inscription`}>{t.home.register}</a></p>
    </form>
  );
}

const WILAYAS = ["Adrar","Chlef","Laghouat","Oum El Bouaghi","Batna","Béjaïa","Biskra","Béchar","Blida","Bouira","Tamanrasset","Tébessa","Tlemcen","Tiaret","Tizi Ouzou","Alger","Djelfa","Jijel","Sétif","Saïda","Skikda","Sidi Bel Abbès","Annaba","Guelma","Constantine","Médéa","Mostaganem","M'Sila","Mascara","Ouargla","Oran","El Bayadh","Illizi","Bordj Bou Arréridj","Boumerdès","El Tarf","Tindouf","Tissemsilt","El Oued","Khenchela","Souk Ahras","Tipaza","Mila","Aïn Defla","Naâma","Aïn Témouchent","Ghardaïa","Relizane","Timimoun","Bordj Badji Mokhtar","Ouled Djellal","Béni Abbès","In Salah","In Guezzam","Touggourt","Djanet","El M'Ghair","El Meniaa"];

export function RegisterForm({ locale, t, initialRole }: { locale: Locale; t: Dict; initialRole: string }) {
  const [st, action, pending] = useActionState<FormState, FormData>(register, {});
  const [role, setRole] = useState(st.fields?.role || initialRole);
  const f = st.fields ?? {};
  return (
    <form action={action} className="card">
      {st.error && <p className="alert" role="alert">{st.error}</p>}
      <input type="hidden" name="locale" value={locale} />
      <div className="fg">
        <label className="full">{t.auth.role}
          <select name="role" value={role} onChange={(e) => setRole(e.target.value)}>
            {(["magasin", "pro", "client", "livreur"] as const).map((r) => <option key={r} value={r}>{t.roles[r]}</option>)}
          </select>
        </label>
        <label className="full">{t.auth.fullName}<input name="full_name" required minLength={2} maxLength={100} autoComplete="name" defaultValue={f.full_name} /></label>
        <label>{t.auth.email}<input name="email" type="email" required autoComplete="email" defaultValue={f.email} dir="ltr" /></label>
        <label>{t.auth.phone}<input name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={30} defaultValue={f.phone} dir="ltr" /></label>
        <label className="full">{t.auth.password} <span>({t.auth.passwordHint})</span><input name="password" type="password" required minLength={8} autoComplete="new-password" /></label>
        {role === "magasin" && (
          <>
            <label className="full">{t.auth.businessName}<input name="business_name" required maxLength={120} defaultValue={f.business_name} /></label>
            <label>{t.auth.salesMode}
              <select name="sales_mode" defaultValue={f.sales_mode || "both"}>
                {(["both", "b2c", "b2b"] as const).map((m) => <option key={m} value={m}>{t.auth.modes[m]}</option>)}
              </select>
            </label>
          </>
        )}
        {role === "pro" && (
          <label className="full">{t.auth.garageName}<input name="company" maxLength={120} defaultValue={f.company} /></label>
        )}
        <label>{t.auth.wilaya}
          <select name="wilaya" defaultValue={f.wilaya || ""}>
            <option value="">—</option>
            {WILAYAS.map((w, i) => <option key={w} value={w}>{String(i + 1).padStart(2, "0")} · {w}</option>)}
          </select>
        </label>
      </div>
      <button className="btn y w" disabled={pending}>{t.auth.submitRegister}</button>
      <p className="sub">{t.auth.hasAccount} <a href={`/${locale}/connexion`}>{t.home.login}</a></p>
    </form>
  );
}
