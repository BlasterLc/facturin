import type { DocumentoExtraido, ItemDocumento } from "../../src/tipos";

function linea(descripcion: string, subtotal: number, descuento: number, flete: number, netoLinea: number): ItemDocumento {
  return {
    codigo: null,
    descripcion,
    cantidad: 1,
    precioUnitario: subtotal,
    subtotal,
    descuento,
    flete,
    netoLinea,
    impuestoEspecifico: null,
  };
}

export const facturaReal: DocumentoExtraido = {
  tipoDocumento: "factura",
  emisor: "Distribuidora Ejemplo SpA",
  rutEmisor: "12345678-5",
  receptor: "Comercial Muestra Ltda",
  folio: "000123456",
  fecha: "2024-07-29",
  items: [
    linea("Producto A", 11895, 2807, 591, 9679),
    linea("Producto B", 4214, 995, 197, 3416),
    linea("Producto C", 4214, 995, 197, 3416),
    linea("Producto D", 5182, 1036, 276, 4422),
    linea("Producto E", 2752, 550, 138, 2340),
    linea("Producto F", 2752, 550, 138, 2340),
  ],
  neto: 25613,
  exento: null,
  depositoEnvases: null,
  iva: 4866,
  impuestosAdicionales: [
    { nombre: "IABA 10%", monto: 1084 },
    { nombre: "IABA 18%", monto: 2382 },
  ],
  total: 33945,
  categoria: "alimentacion",
};

export const boletaEjemplo: DocumentoExtraido = {
  tipoDocumento: "boleta",
  emisor: "Comercio Ejemplo",
  rutEmisor: "12345678-5",
  receptor: null,
  folio: null,
  fecha: "2020-05-07",
  items: [
    {
      codigo: null,
      descripcion: "Producto",
      cantidad: 2,
      precioUnitario: 15000,
      subtotal: 30000,
      descuento: null,
      flete: null,
      netoLinea: null,
      impuestoEspecifico: null,
    },
  ],
  neto: null,
  exento: null,
  depositoEnvases: null,
  iva: 4790,
  impuestosAdicionales: [],
  total: 30000,
  categoria: "otro",
};
