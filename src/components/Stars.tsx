import { Fragment } from "react";
import { initials } from "@/lib/initials";

/** Note en étoiles (affichage), remplie au dixième près. */
export function Stars({ value, label, size }: { value: number; label: string; size?: number }) {
  return (
    <span className="stars" role="img" aria-label={label} style={{ ["--v" as string]: Math.max(0, Math.min(5, value)), fontSize: size }}>
      ★★★★★
    </span>
  );
}

/** Choix de note de 1 à 5 étoiles, sans JavaScript (boutons radio). */
export function StarInput({ name, label, value, required, uid }: { name: string; label: string; value?: number | null; required?: boolean; uid?: string }) {
  const pre = uid ?? name;
  return (
    <fieldset className="starin">
      <legend>{label}</legend>
      <div className="starrow">
        {/* Ordre 5→1 dans le HTML, affiché 1→5 (row-reverse) : "~" colore les étoiles plus basses. */}
        {[5, 4, 3, 2, 1].map((n) => (
          <Fragment key={n}>
            <input type="radio" id={`${pre}-${n}`} name={name} value={n} defaultChecked={value === n} required={required && n === 5} />
            <label htmlFor={`${pre}-${n}`} title={`${n}/5`}>★<span className="vh">{n}/5</span></label>
          </Fragment>
        ))}
      </div>
    </fieldset>
  );
}

/** Photo de profil, ou initiales sur fond jaune s'il n'y en a pas. */
export function Avatar({ id, name, size = 56 }: { id: string | null; name: string; size?: number }) {
  return id
    // eslint-disable-next-line @next/next/no-img-element
    ? <img className="avatar" src={`/api/f/${id}`} alt="" width={size} height={size} style={{ width: size, height: size }} />
    : <span className="avatar ini" aria-hidden style={{ width: size, height: size, fontSize: size * 0.38 }}>{initials(name)}</span>;
}
