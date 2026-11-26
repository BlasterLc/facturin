import type { DocumentoExtraido, OrigenRegistro, RegistroDocumento } from "@facturin/core";
import { en } from "../src/features/app/idiomas/en";
import { es } from "../src/features/app/idiomas/es";
import { filtrarRegistros, mesesConDocumentos } from "../src/features/app/lib/filtros";

function registro(id: string, emisor: string, folio: string, fecha: string | null, procedencia: OrigenRegistro): RegistroDocumento {
  const documento = { emisor, folio, fecha, tipoDocumento: "factura", items: [], impuestosAdicionales: [] } as unknown as DocumentoExtraido;
  return {
    id,
    creadoEn: "2026-11-24T10:00:00.000Z",
    documento,
    validacion: { ok: true, errores: [], advertencias: [], sugerencias: [] },
    procedencia,
    editadoPorUsuario: false,
  };
}

const registros = [
  registro("a", "Lácteos Maule SpA", "90417", "2026-11-20", "nube"),
  registro("b", "Bebidas del Sur Ltda.", "48213", "2026-11-21", "dispositivo"),
  registro("c", "Panadería La Espiga", "5561", "2026-10-15", "manual"),
  registro("d", "Sin fecha", "1", null, "dispositivo"),
];

const ids = (r: RegistroDocumento[]) => r.map((x) => x.id);

test("sin filtros devuelve todo", () => {
  expect(ids(filtrarRegistros(registros, { texto: "", mes: "", origen: "todos" }))).toEqual(["a", "b", "c", "d"]);
});

test("busca por proveedor sin tildes ni mayúsculas, y por folio", () => {
  expect(ids(filtrarRegistros(registros, { texto: "lacteos", mes: "", origen: "todos" }))).toEqual(["a"]);
  expect(ids(filtrarRegistros(registros, { texto: "PANADERÍA", mes: "", origen: "todos" }))).toEqual(["c"]);
  expect(ids(filtrarRegistros(registros, { texto: "482", mes: "", origen: "todos" }))).toEqual(["b"]);
});

test("filtra por mes del documento; sin fecha usa el día en que se guardó", () => {
  expect(ids(filtrarRegistros(registros, { texto: "", mes: "2026-11", origen: "todos" }))).toEqual(["a", "b", "d"]);
  expect(ids(filtrarRegistros(registros, { texto: "", mes: "2026-10", origen: "todos" }))).toEqual(["c"]);
});

test("filtra por origen", () => {
  expect(ids(filtrarRegistros(registros, { texto: "", mes: "", origen: "dispositivo" }))).toEqual(["b", "d"]);
  expect(ids(filtrarRegistros(registros, { texto: "", mes: "", origen: "manual" }))).toEqual(["c"]);
});

test("meses con documentos, del más reciente al más antiguo, en el idioma de la pantalla", () => {
  expect(mesesConDocumentos(registros, es.historial.meses)).toEqual([
    { valor: "2026-11", texto: "Noviembre 2026" },
    { valor: "2026-10", texto: "Octubre 2026" },
  ]);
  expect(mesesConDocumentos(registros, en.historial.meses)[0]).toEqual({ valor: "2026-11", texto: "November 2026" });
});
