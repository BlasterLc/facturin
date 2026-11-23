export function aEntero(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === "") return null;
  if (typeof valor === "number") return valor;
  const limpio = String(valor).replace(/[^\d,.\-]/g, "");
  if (limpio === "") return null;
  if (/^-?\d{1,3}(\.\d{3})+$/.test(limpio)) return parseInt(limpio.replace(/\./g, ""), 10);
  if (/^-?\d+$/.test(limpio)) return parseInt(limpio, 10);
  const n = Number(limpio.replace(",", "."));
  return Number.isNaN(n) ? null : n;
}

export function normalizarFecha(valor: unknown): string | null {
  if (!valor) return null;
  const s = String(valor).trim();
  let a: number;
  let m: number;
  let d: number;
  let r = /(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(s);
  if (r) {
    d = +r[1];
    m = +r[2];
    a = +r[3];
  } else {
    r = /(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (!r) return null;
    a = +r[1];
    m = +r[2];
    d = +r[3];
  }
  const f = new Date(Date.UTC(a, m - 1, d));
  if (f.getUTCFullYear() !== a || f.getUTCMonth() !== m - 1 || f.getUTCDate() !== d) return null;
  return String(a).padStart(4, "0") + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
}

export function normalizarRut(valor: unknown): string | null {
  if (!valor) return null;
  const r = /(\d[\d.]*)\s*-\s*([\dkK])/.exec(String(valor));
  if (!r) {
    const limpio = String(valor).replace(/^\s*r\.?\s*u\.?\s*t\.?\s*:?\s*/i, "").trim();
    return limpio === "" ? null : limpio;
  }
  return r[1].replace(/\./g, "") + "-" + r[2].toUpperCase();
}

function dvRut(cuerpo: string): string {
  let suma = 0;
  let factor = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += parseInt(cuerpo[i], 10) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const resto = 11 - (suma % 11);
  if (resto === 11) return "0";
  if (resto === 10) return "K";
  return String(resto);
}

export function rutValido(rut: string | null): boolean {
  if (!rut) return false;
  const r = /^(\d+)-([\dK])$/.exec(rut);
  if (!r) return false;
  return dvRut(r[1]) === r[2];
}
