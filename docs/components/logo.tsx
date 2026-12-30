export function LogoMark() {
  return (
    <span className="brand">
      <svg className="brand-mark" viewBox="0 0 100 100" aria-hidden="true">
        <path fill="currentColor" d="M8 4 H36 V30 L8 58 Z" />
        <path fill="currentColor" d="M8 72 L46 34 H86 L24 96 H8 Z" />
        <path fill="currentColor" d="M92 42 V96 H64 V70 Z" />
      </svg>
      <span className="brand-name">Hacado</span>
      <span className="brand-divider" aria-hidden="true" />
      <span className="brand-word">Docs</span>
    </span>
  );
}
