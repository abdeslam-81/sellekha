export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 30 36" aria-hidden="true">
      <path d="M15 35C15 35 2 21.5 2 13.5A13 13 0 0 1 28 13.5C28 21.5 15 35 15 35Z" fill="#FFC400" />
      <path d="M15 6.2 21.4 9.9V17.3L15 21 8.6 17.3V9.9Z" fill="#16161A" />
      <circle cx="15" cy="13.6" r="3.1" fill="#FFC400" />
    </svg>
  );
}

export function Logo({ href }: { href: string }) {
  return (
    <a className="logo" href={href} aria-label="Sellekha">
      <LogoMark />
      {href.split("/")[1] === "ar" ? <span className="ar-brand">سلّكها</span> : "Sellekha"}
    </a>
  );
}
