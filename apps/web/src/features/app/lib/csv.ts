import { exportarCsv, type RegistroDocumento } from "@facturin/core";

/** Descarga los registros como CSV listo para Excel (separador `;`). */
export function descargarCsv(registros: RegistroDocumento[], nombre = "facturin"): void {
  const texto = exportarCsv(registros, { conBom: true });
  const blob = new Blob([texto], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = `${nombre}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
