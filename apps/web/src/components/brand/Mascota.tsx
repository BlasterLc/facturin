const CUERPO = "M22 74 V50 A26 26 0 0 1 74 50 V66 Q74 78 60 78 H36 Q22 78 22 66 Z";

export function MascotaDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <radialGradient id="mascota-cuerpo" cx="0.35" cy="0.18" r="0.95">
          <stop offset="0" stopColor="#a78bfa" />
          <stop offset="0.35" stopColor="#7c3aed" />
          <stop offset="0.7" stopColor="#6d28d9" />
          <stop offset="1" stopColor="#3b0f8c" />
        </radialGradient>
        <linearGradient id="mascota-brillo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.65" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="mascota-sombreado" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.45" stopColor="#2e1065" stopOpacity="0" />
          <stop offset="1" stopColor="#2e1065" stopOpacity="0.5" />
        </linearGradient>
        <radialGradient id="mascota-ojo" cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#fafaf9" />
          <stop offset="1" stopColor="#d6d3d1" />
        </radialGradient>
        <radialGradient id="mascota-mano" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#86efac" />
          <stop offset="0.5" stopColor="#22c55e" />
          <stop offset="1" stopColor="#15803d" />
        </radialGradient>
        <linearGradient id="mascota-ticket" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4eaa9" />
          <stop offset="0.55" stopColor="#e9d77f" />
          <stop offset="1" stopColor="#c9b45e" />
        </linearGradient>
        <clipPath id="mascota-recorte">
          <path d={CUERPO} />
        </clipPath>
        <filter id="mascota-desenfoque" x="-20%" y="-100%" width="140%" height="300%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>
    </svg>
  );
}

function Ticket({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path
        d="M-8 -10.5 H8 V10.5 L5.3 8.3 L2.7 10.5 L0 8.3 L-2.7 10.5 L-5.3 8.3 L-8 10.5 Z"
        fill="url(#mascota-ticket)"
        stroke="#b8a24f"
        strokeWidth="0.7"
        strokeLinejoin="round"
      />
      <circle cx="-4.6" cy="-6.6" r="1.5" fill="#6d28d9" />
      <rect x="-1.6" y="-7.4" width="6.6" height="1.6" rx="0.8" fill="#8a7536" opacity="0.6" />
      <rect x="-5.6" y="-2.6" width="11.2" height="1.5" rx="0.75" fill="#8a7536" opacity="0.5" />
      <rect x="-5.6" y="0.8" width="8" height="1.5" rx="0.75" fill="#8a7536" opacity="0.5" />
      <rect x="-6.4" y="-9.6" width="12.8" height="1.2" rx="0.6" fill="#fff" opacity="0.45" />
    </g>
  );
}

function Mano({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx="7" ry="5.5" fill="url(#mascota-mano)" />
      <ellipse cx={cx - 1.8} cy={cy - 2.4} rx="3.6" ry="1.5" fill="#fff" opacity="0.35" />
    </g>
  );
}

function Cuerpo() {
  return (
    <>
      <path fill="url(#mascota-cuerpo)" d={CUERPO} />
      <g clipPath="url(#mascota-recorte)">
        <rect x="22" y="24" width="52" height="54" fill="url(#mascota-sombreado)" />
        <ellipse cx="40" cy="34" rx="20" ry="9" fill="url(#mascota-brillo)" opacity="0.5" />
      </g>
    </>
  );
}

export function MascotaSaluda() {
  return (
    <svg viewBox="0 0 96 96" width="100%" height="100%" className="block" aria-hidden="true">
      <ellipse className="mascota-sombra" cx="48" cy="87" rx="28" ry="3.2" fill="#4c1d95" opacity="0.4" filter="url(#mascota-desenfoque)" />
      <g className="mascota-salta-cuerpo">
        <Mano cx={15} cy={64} />
        <Cuerpo />
        <ellipse className="mascota-parpadeo" cx="41" cy="48" rx="4" ry="5.5" fill="url(#mascota-ojo)" />
        <ellipse className="mascota-parpadeo" cx="59" cy="48" rx="4" ry="5.5" fill="url(#mascota-ojo)" />
        <g className="mascota-brazo">
          <g className="mascota-ticket-agita">
            <Ticket transform="translate(81 41) rotate(6)" />
          </g>
          <Mano cx={80} cy={58} />
        </g>
      </g>
    </svg>
  );
}

export function MascotaMuestra() {
  return (
    <svg viewBox="0 0 96 96" width="100%" height="100%" className="block" role="img" aria-label="Facturín muestra su ticket amarillo">
      <ellipse cx="48" cy="87" rx="28" ry="3.2" fill="#4c1d95" opacity="0.4" filter="url(#mascota-desenfoque)" />
      <g className="mascota-brinca">
        <Cuerpo />
        <ellipse className="mascota-parpadeo" cx="39" cy="51" rx="4" ry="5.5" fill="url(#mascota-ojo)" />
        <ellipse className="mascota-parpadeo" cx="57" cy="51" rx="4" ry="5.5" fill="url(#mascota-ojo)" />
        <g className="mascota-muestra">
          <g className="mascota-ticket-mece">
            <Ticket transform="translate(48 60) scale(1.45)" />
          </g>
          <Mano cx={33} cy={70} />
          <Mano cx={63} cy={70} />
        </g>
      </g>
    </svg>
  );
}
