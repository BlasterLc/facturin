/**
 * Monto en pesos escrito por la persona: siempre un entero. Los puntos son separadores de miles y
 * lo que venga después de una coma decimal se descarta. `null` si no hay ningún dígito.
 */
export function parsearMonto(texto: string): number | null {
  const [entero] = texto.split(",");
  const digitos = entero.replace(/\D/g, "");
  if (digitos === "") return null;
  const valor = Number(digitos);
  return /^[^\d]*-/.test(entero) && valor !== 0 ? -valor : valor;
}
