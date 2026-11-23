type LogoProps = {
  tamano?: number;
  className?: string;
};

export function Logo({ tamano = 28, className }: LogoProps) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 48 48" aria-hidden="true" className={className}>
      <rect x="4" y="35" width="40" height="6" rx="3" className="fill-sol" />
      <path d="M10 36V22a14 14 0 0 1 28 0v14z" className="fill-accent" />
      <circle cx="19" cy="23" r="4.2" className="fill-canvas" />
      <circle cx="29" cy="23" r="4.2" className="fill-canvas" />
      <circle cx="19.8" cy="23.4" r="1.9" className="fill-ink" />
      <circle cx="29.8" cy="23.4" r="1.9" className="fill-ink" />
      <ellipse cx="11" cy="35" rx="4.5" ry="3.2" className="fill-hoja" />
      <ellipse cx="37" cy="35" rx="4.5" ry="3.2" className="fill-hoja" />
    </svg>
  );
}

export function Marca({ tamanoTexto = "text-lg" }: { tamanoTexto?: string }) {
  return (
    <span className="flex items-center gap-2">
      <Logo />
      <span className={`font-display font-medium tracking-[-0.01em] ${tamanoTexto}`}>Facturín</span>
    </span>
  );
}
