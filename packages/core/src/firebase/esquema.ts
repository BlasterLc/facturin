// Schema JSON de la salida estructurada (JSON Schema plano). Es el `completaSchema`
// validado a mano en spikes/nano-check: se usa tal cual como `responseConstraint`
// en el dispositivo y como `responseJsonSchema` en la nube. Los montos son enteros.

const entero = { type: "integer" } as const;
const texto = { type: "string" } as const;

const esquemaItem = {
  type: "object",
  properties: {
    codigo: texto,
    descripcion: texto,
    cantidad: entero,
    precioUnitario: entero,
    subtotal: entero,
    descuento: entero,
    flete: entero,
    netoLinea: entero,
    impuestoEspecifico: entero
  },
  required: ["descripcion", "cantidad", "precioUnitario", "subtotal"]
};

export const esquemaDocumento = {
  type: "object",
  properties: {
    tipoDocumento: { type: "string", enum: ["boleta", "factura", "otro"] },
    emisor: texto,
    rutEmisor: texto,
    receptor: texto,
    folio: texto,
    fecha: texto,
    items: { type: "array", items: esquemaItem },
    neto: entero,
    exento: entero,
    depositoEnvases: entero,
    iva: entero,
    impuestosAdicionales: {
      type: "array",
      items: {
        type: "object",
        properties: { nombre: texto, monto: entero },
        required: ["nombre", "monto"]
      }
    },
    total: entero,
    condicionPago: texto,
    fechaVencimiento: texto
  },
  required: ["tipoDocumento", "emisor", "rutEmisor", "fecha", "items", "total"]
};
