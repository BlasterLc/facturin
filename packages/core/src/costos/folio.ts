/** El folio sin espacios ni ceros a la izquierda, para comparar facturas; `null` si no identifica ninguna. */
export function claveFolio(folio: string | null): string | null {
  const clave = (folio ?? "").trim().replace(/^0+/, "");
  return clave === "" ? null : clave;
}
