import { crearControladorFlujo } from "../src/flujo";
import type { ControladorFlujo, EstadoFlujo } from "../src/flujo";
import { ErrorLectura, leerDocumento } from "../src/leerDocumento";
import { ErrorAlmacenamiento } from "../src/repositorio";
import type { NuevoRegistro, RepositorioDocumentos } from "../src/repositorio";
import type { DocumentoExtraido, OpcionesExtraccion, ProveedorIA, RegistroDocumento, ResultadoLectura } from "../src/tipos";
import { boletaEjemplo, facturaReal } from "./fixtures/documentos";

// Envoltura transparente: permite observar qué devolvió leerDocumento (p. ej. tras cancelar).
jest.mock("../src/leerDocumento", () => {
  const real = jest.requireActual("../src/leerDocumento");
  return { ...real, leerDocumento: jest.fn(real.leerDocumento) };
});
const leerDocumentoMock = leerDocumento as jest.MockedFunction<typeof leerDocumento>;

const hoy = new Date("2026-11-22T00:00:00Z");
const imagen = new Blob(["x"]);
const roto: DocumentoExtraido = { ...facturaReal, neto: 25513, iva: 4186 };

interface Diferido<T> {
  promesa: Promise<T>;
  resolver(valor: T): void;
  rechazar(error: unknown): void;
}
function deferred<T>(): Diferido<T> {
  let resolver!: (valor: T) => void;
  let rechazar!: (error: unknown) => void;
  const promesa = new Promise<T>((res, rej) => {
    resolver = res;
    rechazar = rej;
  });
  return { promesa, resolver, rechazar };
}

// Vacía la cola de microtareas sin temporizadores.
async function vaciar(): Promise<void> {
  for (let i = 0; i < 20; i++) await Promise.resolve();
}

type Extraer = jest.Mock<Promise<unknown>, [Blob, "dispositivo" | "nube", OpcionesExtraccion?]>;

function proveedor(local: boolean, porDestino: Partial<Record<"dispositivo" | "nube", () => Promise<unknown>>>) {
  const extraer: Extraer = jest.fn((_imagen: Blob, destino: "dispositivo" | "nube") => {
    const f = porDestino[destino];
    return f ? f() : Promise.reject(new Error(`destino inesperado: ${destino}`));
  });
  const p: ProveedorIA & { extraer: Extraer } = {
    disponibleLocal: jest.fn().mockResolvedValue(local),
    extraer,
  };
  return p;
}
const destinos = (p: { extraer: Extraer }) => p.extraer.mock.calls.map((c) => c[1]);

function repositorio(guardar?: (r: NuevoRegistro) => Promise<RegistroDocumento>) {
  const guardarMock = jest.fn(
    guardar ?? (async (r: NuevoRegistro): Promise<RegistroDocumento> => ({ ...r, id: "doc-1", creadoEn: "2026-11-22T10:00:00.000Z" })),
  );
  const repo: RepositorioDocumentos & { guardar: typeof guardarMock } = {
    guardar: guardarMock,
    obtener: jest.fn(),
    listar: jest.fn(),
    actualizar: jest.fn(),
    eliminar: jest.fn(),
    contarPorProcedencia: jest.fn(),
  };
  return repo;
}

function crear(p: ProveedorIA, repo = repositorio(), fecha: Date = hoy) {
  const c = crearControladorFlujo({ proveedor: p, repositorio: repo, hoy: () => fecha });
  const historial: EstadoFlujo[] = [];
  c.suscribirse((e) => historial.push(e));
  return { c, repo, historial };
}

// Espera (sin temporizadores) a que el controlador llegue a una fase.
function hasta(c: ControladorFlujo, fase: EstadoFlujo["fase"]): Promise<EstadoFlujo> {
  if (c.estado().fase === fase) return Promise.resolve(c.estado());
  return new Promise((resolve) => {
    const baja = c.suscribirse((e) => {
      if (e.fase === fase) {
        baja();
        resolve(e);
      }
    });
  });
}

function enRevision(e: EstadoFlujo) {
  if (e.fase !== "revision") throw new Error(`se esperaba revision y llegó ${e.fase}`);
  return e;
}

const documentoVacio: DocumentoExtraido = {
  tipoDocumento: "factura",
  emisor: null,
  rutEmisor: null,
  receptor: null,
  folio: null,
  fecha: null,
  items: [],
  neto: null,
  exento: null,
  depositoEnvases: null,
  iva: null,
  impuestosAdicionales: [],
  total: null,
  categoria: "otro",
};

beforeEach(() => leerDocumentoMock.mockClear());

describe("crearControladorFlujo", () => {
  it("empieza en inicio", () => {
    const { c } = crear(proveedor(true, {}));
    expect(c.estado()).toEqual({ fase: "inicio" });
  });

  // 1
  it("flujo local feliz: leyendo en el dispositivo y luego revision ok", async () => {
    const p = proveedor(true, { dispositivo: async () => facturaReal });
    const { c, historial } = crear(p);
    const promesa = c.procesar(imagen);
    expect(c.estado()).toEqual({ fase: "leyendo", destino: "dispositivo" });
    await expect(promesa).resolves.toBeUndefined();

    expect(historial.map((e) => e.fase)).toEqual(["leyendo", "revision"]);
    expect(historial[0]).toEqual({ fase: "leyendo", destino: "dispositivo" });
    const r = enRevision(c.estado());
    expect(r.documento).toEqual(facturaReal);
    expect(r.validacion.ok).toBe(true);
    expect(r.validacion.errores).toEqual([]);
    expect(r.procedencia).toBe("dispositivo");
    expect(r.lectura).toBe("ok");
    expect(destinos(p)).toEqual(["dispositivo"]);
  });

  // 2
  it("escalamiento: consentimiento por lectura-no-cuadra, true → leyendo en la nube → revision desde la nube", async () => {
    const p = proveedor(true, { dispositivo: async () => roto, nube: async () => facturaReal });
    const { c, historial } = crear(p);
    const promesa = c.procesar(imagen);

    const dialogo = await hasta(c, "consentimiento");
    if (dialogo.fase !== "consentimiento") throw new Error("fase");
    expect(dialogo.motivo.tipo).toBe("lectura-no-cuadra");
    expect(dialogo.motivo.tipo === "lectura-no-cuadra" && dialogo.motivo.validacion.ok).toBe(false);
    expect(dialogo.motivo.tipo === "lectura-no-cuadra" && dialogo.motivo.validacion.errores.length).toBeGreaterThan(0);
    expect(destinos(p)).toEqual(["dispositivo"]);

    c.responderConsentimiento(true);
    expect(c.estado()).toEqual({ fase: "leyendo", destino: "nube" });
    await promesa;

    const r = enRevision(c.estado());
    expect(r.procedencia).toBe("nube");
    expect(r.lectura).toBe("ok");
    expect(r.documento).toEqual(facturaReal);
    expect(r.validacion.ok).toBe(true);
    expect(destinos(p)).toEqual(["dispositivo", "nube"]);
    expect(historial.map((e) => (e.fase === "leyendo" ? `leyendo:${e.destino}` : e.fase))).toEqual([
      "leyendo:dispositivo",
      "consentimiento",
      "leyendo:nube",
      "revision",
    ]);
  });

  // 3
  it("consentimiento rechazado: revision para revisar desde el dispositivo, nunca la nube", async () => {
    const p = proveedor(true, { dispositivo: async () => roto, nube: async () => facturaReal });
    const { c } = crear(p);
    const promesa = c.procesar(imagen);
    await hasta(c, "consentimiento");
    c.responderConsentimiento(false);
    await promesa;

    const r = enRevision(c.estado());
    expect(r.lectura).toBe("revisar");
    expect(r.procedencia).toBe("dispositivo");
    expect(r.documento).toEqual(roto);
    expect(r.validacion.ok).toBe(false);
    expect(destinos(p)).not.toContain("nube");
  });

  // 4
  it("sin IA local y consentimiento rechazado: fase manual sin llamar a extraer", async () => {
    const p = proveedor(false, { nube: async () => facturaReal });
    const { c, historial } = crear(p);
    const promesa = c.procesar(imagen);
    const dialogo = await hasta(c, "consentimiento");
    expect(dialogo).toEqual({ fase: "consentimiento", motivo: { tipo: "sin-ia-local" } });
    c.responderConsentimiento(false);
    await promesa;

    expect(c.estado()).toEqual({ fase: "manual" });
    expect(p.extraer).not.toHaveBeenCalled();
    expect(historial.map((e) => e.fase)).toEqual(["leyendo", "consentimiento", "manual"]);
  });

  it("sin IA local y consentimiento aceptado: leyendo en la nube y revision desde la nube", async () => {
    const p = proveedor(false, { nube: async () => facturaReal });
    const { c } = crear(p);
    const promesa = c.procesar(imagen);
    await hasta(c, "consentimiento");
    c.responderConsentimiento(true);
    expect(c.estado()).toEqual({ fase: "leyendo", destino: "nube" });
    await promesa;
    const r = enRevision(c.estado());
    expect(r.procedencia).toBe("nube");
    expect(r.lectura).toBe("ok");
    expect(destinos(p)).toEqual(["nube"]);
  });

  it("la lectura local falla y se rechaza la nube: fase manual con motivo lectura-fallida", async () => {
    const p = proveedor(true, { dispositivo: async () => Promise.reject(new Error("modelo local caído")) });
    const { c } = crear(p);
    const promesa = c.procesar(imagen);
    const dialogo = await hasta(c, "consentimiento");
    expect(dialogo).toEqual({ fase: "consentimiento", motivo: { tipo: "lectura-fallida" } });
    c.responderConsentimiento(false);
    await promesa;
    expect(c.estado()).toEqual({ fase: "manual" });
    expect(destinos(p)).toEqual(["dispositivo"]);
  });

  // 5
  it("cancelar durante leyendo vuelve a inicio y el resultado tardío no cambia nada", async () => {
    const local = deferred<unknown>();
    const p = proveedor(true, { dispositivo: () => local.promesa });
    const { c, repo, historial } = crear(p);
    const promesa = c.procesar(imagen);
    await vaciar();
    expect(c.estado()).toEqual({ fase: "leyendo", destino: "dispositivo" });

    c.cancelar();
    expect(c.estado()).toEqual({ fase: "inicio" });
    await expect(promesa).resolves.toBeUndefined();
    const notificaciones = historial.length;

    local.resolver(facturaReal);
    await vaciar();
    expect(c.estado()).toEqual({ fase: "inicio" });
    expect(historial.length).toBe(notificaciones);
    expect(repo.guardar).not.toHaveBeenCalled();
  });

  it("un resultado tardío que no cuadra tras cancelar no abre el diálogo ni llama a la nube", async () => {
    const local = deferred<unknown>();
    const p = proveedor(true, { dispositivo: () => local.promesa, nube: async () => facturaReal });
    const { c, historial } = crear(p);
    const promesa = c.procesar(imagen);
    await vaciar();
    c.cancelar();
    await promesa;
    const notificaciones = historial.length;

    local.resolver(roto);
    await vaciar();
    expect(c.estado()).toEqual({ fase: "inicio" });
    expect(historial.length).toBe(notificaciones);
    expect(destinos(p)).not.toContain("nube");
    // leerDocumento recibió "no" y terminó con la lectura local, sin nube.
    const resultado = (await leerDocumentoMock.mock.results[0].value) as ResultadoLectura;
    expect(resultado.estado).toBe("revisar");
    expect(resultado.estado !== "cancelado" && resultado.procedencia).toBe("dispositivo");
  });

  // 6
  it("cancelar con el diálogo abierto: inicio, el consentimiento se resuelve como false y nunca se llama a la nube", async () => {
    const p = proveedor(true, { dispositivo: async () => roto, nube: async () => facturaReal });
    const { c, historial } = crear(p);
    const promesa = c.procesar(imagen);
    await hasta(c, "consentimiento");

    c.cancelar();
    expect(c.estado()).toEqual({ fase: "inicio" });
    await expect(promesa).resolves.toBeUndefined();
    const notificaciones = historial.length;

    // Si el consentimiento no se hubiera resuelto, leerDocumento no terminaría nunca;
    // termina con la lectura local ("revisar", dispositivo), es decir, recibió false.
    const resultado = (await leerDocumentoMock.mock.results[0].value) as ResultadoLectura;
    expect(resultado.estado).toBe("revisar");
    expect(resultado.estado !== "cancelado" && resultado.procedencia).toBe("dispositivo");
    await vaciar();
    expect(c.estado()).toEqual({ fase: "inicio" });
    expect(historial.length).toBe(notificaciones);
    expect(destinos(p)).not.toContain("nube");

    // Una respuesta tardía al diálogo ya cerrado no hace nada.
    c.responderConsentimiento(true);
    await vaciar();
    expect(c.estado()).toEqual({ fase: "inicio" });
    expect(destinos(p)).not.toContain("nube");
  });

  it("aceptar la nube y cancelar en el mismo tick: el proveedor nunca recibe la nube", async () => {
    const p = proveedor(true, { dispositivo: async () => roto, nube: async () => facturaReal });
    const { c, historial } = crear(p);
    const promesa = c.procesar(imagen);
    await hasta(c, "consentimiento");

    c.responderConsentimiento(true);
    c.cancelar();
    expect(c.estado()).toEqual({ fase: "inicio" });
    await promesa;
    await vaciar();
    const notificaciones = historial.length;
    await vaciar();

    expect(destinos(p)).toEqual(["dispositivo"]);
    expect(c.estado()).toEqual({ fase: "inicio" });
    expect(historial.length).toBe(notificaciones);
  });

  it("sin IA local, aceptar y cancelar en el mismo tick: extraer nunca se llama", async () => {
    const p = proveedor(false, { nube: async () => facturaReal });
    const { c } = crear(p);
    const promesa = c.procesar(imagen);
    await hasta(c, "consentimiento");
    c.responderConsentimiento(true);
    c.cancelar();
    await promesa;
    await vaciar();
    expect(p.extraer).not.toHaveBeenCalled();
    expect(c.estado()).toEqual({ fase: "inicio" });
  });

  it("cancelar mientras se lee en la nube aborta la señal entregada al proveedor y el resultado tardío se ignora", async () => {
    const nube = deferred<unknown>();
    const p = proveedor(true, { dispositivo: async () => roto, nube: () => nube.promesa });
    const { c, repo, historial } = crear(p);
    const promesa = c.procesar(imagen);
    await hasta(c, "consentimiento");
    c.responderConsentimiento(true);
    await vaciar();
    expect(destinos(p)).toEqual(["dispositivo", "nube"]);
    const senal = p.extraer.mock.calls[1][2]?.signal;
    expect(senal).toBeDefined();
    expect(senal?.aborted).toBe(false);

    c.cancelar();
    expect(senal?.aborted).toBe(true);
    expect(c.estado()).toEqual({ fase: "inicio" });
    await promesa;
    const notificaciones = historial.length;

    nube.resolver(facturaReal);
    await vaciar();
    expect(c.estado()).toEqual({ fase: "inicio" });
    expect(historial.length).toBe(notificaciones);
    expect(repo.guardar).not.toHaveBeenCalled();
  });

  it("reiniciar o iniciarManual también abortan la señal de la lectura en curso", async () => {
    for (const abandonar of ["reiniciar", "iniciarManual"] as const) {
      const local = deferred<unknown>();
      const p = proveedor(true, { dispositivo: () => local.promesa });
      const { c } = crear(p);
      const promesa = c.procesar(imagen);
      await vaciar();
      const senal = p.extraer.mock.calls[0][2]?.signal;
      expect(senal?.aborted).toBe(false);
      c[abandonar]();
      expect(senal?.aborted).toBe(true);
      await promesa;
    }
  });

  it("cada lectura recibe una señal nueva y sin abortar", async () => {
    const p = proveedor(true, { dispositivo: async () => facturaReal });
    const { c } = crear(p);
    await c.procesar(imagen);
    await c.procesar(imagen);
    const [primera, segunda] = p.extraer.mock.calls.map((llamada) => llamada[2]?.signal);
    expect(primera).toBeDefined();
    expect(segunda).toBeDefined();
    expect(primera).not.toBe(segunda);
    expect(segunda?.aborted).toBe(false);
  });

  it("cancelar con el diálogo sin-ia-local abierto: inicio (no manual) y extraer nunca se llama", async () => {
    const p = proveedor(false, { nube: async () => facturaReal });
    const { c } = crear(p);
    const promesa = c.procesar(imagen);
    await hasta(c, "consentimiento");
    c.cancelar();
    await promesa;
    const resultado = (await leerDocumentoMock.mock.results[0].value) as ResultadoLectura;
    expect(resultado).toEqual({ estado: "cancelado" });
    await vaciar();
    expect(c.estado()).toEqual({ fase: "inicio" });
    expect(p.extraer).not.toHaveBeenCalled();
  });

  it("cancelar fuera de una lectura no hace nada", async () => {
    const { c, historial } = crear(proveedor(true, { dispositivo: async () => facturaReal }));
    c.cancelar();
    expect(c.estado()).toEqual({ fase: "inicio" });
    await c.procesar(imagen);
    const antes = c.estado();
    const notificaciones = historial.length;
    c.cancelar();
    expect(c.estado()).toBe(antes);
    expect(historial.length).toBe(notificaciones);
  });

  // 7
  it("la nube lanza ErrorLectura: fase error reintentable con mensaje en español", async () => {
    const p = proveedor(false, { nube: async () => Promise.reject(new Error("503 Service Unavailable")) });
    const { c } = crear(p);
    const promesa = c.procesar(imagen);
    await hasta(c, "consentimiento");
    c.responderConsentimiento(true);
    await expect(promesa).resolves.toBeUndefined();
    expect(c.estado()).toEqual({ fase: "error", codigo: "LECTURA_FALLIDA_NUBE", mensaje: new ErrorLectura().message, reintentable: true });
    expect(c.estado()).toEqual({ fase: "error", codigo: "LECTURA_FALLIDA_NUBE", mensaje: "No se pudo leer el documento en la nube.", reintentable: true });
  });

  it("la nube sin cupo (429): fase error sin reintento y con el aviso del límite", async () => {
    const sinCupo = Object.assign(new Error("429 Too Many Requests"), { customErrorData: { status: 429 } });
    const p = proveedor(false, { nube: async () => Promise.reject(sinCupo) });
    const { c } = crear(p);
    const promesa = c.procesar(imagen);
    await hasta(c, "consentimiento");
    c.responderConsentimiento(true);
    await expect(promesa).resolves.toBeUndefined();
    expect(c.estado()).toEqual({
      fase: "error",
      codigo: "LECTURA_SIN_CUPO",
      mensaje: "Se alcanzó el límite de lecturas en la nube. Escribe los datos a mano o vuelve a intentarlo más tarde.",
      reintentable: false,
    });
    expect(destinos(p)).toEqual(["nube"]);
  });

  it("un error inesperado: fase error no reintentable con mensaje genérico en español", async () => {
    const p: ProveedorIA = {
      disponibleLocal: jest.fn().mockRejectedValue(new Error("network down")),
      extraer: jest.fn(),
    };
    const { c } = crear(p);
    await expect(c.procesar(imagen)).resolves.toBeUndefined();
    const e = c.estado();
    if (e.fase !== "error") throw new Error(`se esperaba error y llegó ${e.fase}`);
    expect(e.reintentable).toBe(false);
    expect(e.codigo).toBe("LECTURA_ERROR_INESPERADO");
    expect(e.mensaje).toBe("Ocurrió un error inesperado al leer el documento. Intenta de nuevo o ingrésalo a mano.");
    expect(e.mensaje).not.toMatch(/network/i);
  });

  // 8
  it("guardar un documento sin cambios: editadoPorUsuario false, pasa a guardado con el id", async () => {
    const p = proveedor(true, { dispositivo: async () => facturaReal });
    const { c, repo } = crear(p);
    await c.procesar(imagen);
    const r = enRevision(c.estado());

    const copia: DocumentoExtraido = JSON.parse(JSON.stringify(r.documento));
    const registro = await c.guardar(copia);

    expect(repo.guardar).toHaveBeenCalledTimes(1);
    expect(repo.guardar).toHaveBeenCalledWith({
      documento: copia,
      validacion: expect.objectContaining({ ok: true, errores: [] }),
      procedencia: "dispositivo",
      editadoPorUsuario: false,
    });
    expect(registro.id).toBe("doc-1");
    expect(registro.editadoPorUsuario).toBe(false);
    expect(c.estado()).toEqual({ fase: "guardado", id: "doc-1" });
  });

  it("guardar un documento corregido: editadoPorUsuario true y validación recalculada", async () => {
    const p = proveedor(true, { dispositivo: async () => roto });
    const { c, repo } = crear(p);
    const promesa = c.procesar(imagen);
    await hasta(c, "consentimiento");
    c.responderConsentimiento(false);
    await promesa;
    const r = enRevision(c.estado());
    expect(r.validacion.ok).toBe(false);

    const corregido: DocumentoExtraido = { ...r.documento, neto: facturaReal.neto, iva: facturaReal.iva };
    const registro = await c.guardar(corregido);

    const enviado = repo.guardar.mock.calls[0][0];
    expect(enviado.editadoPorUsuario).toBe(true);
    expect(enviado.procedencia).toBe("dispositivo");
    expect(enviado.documento).toEqual(facturaReal);
    expect(enviado.validacion.ok).toBe(true);
    expect(enviado.validacion.errores).toEqual([]);
    expect(registro.validacion.ok).toBe(true);
    expect(registro.editadoPorUsuario).toBe(true);
    expect(c.estado()).toEqual({ fase: "guardado", id: "doc-1" });
  });

  it("guardar revalida con la fecha de deps.hoy", async () => {
    const p = proveedor(true, { dispositivo: async () => facturaReal });
    const repo = repositorio();
    let fecha = hoy;
    const c = crearControladorFlujo({ proveedor: p, repositorio: repo, hoy: () => fecha });
    await c.procesar(imagen);
    const r = enRevision(c.estado());
    expect(r.validacion.ok).toBe(true);
    // Al guardar, "hoy" es 2023: la factura (2024-07-29) queda en el futuro.
    fecha = new Date("2023-01-01T00:00:00Z");
    await c.guardar(r.documento);
    const enviado = repo.guardar.mock.calls[0][0];
    expect(enviado.validacion.errores.map((h) => h.codigo)).toContain("FECHA_INVALIDA");
    expect(enviado.validacion.ok).toBe(false);
  });

  it("modificar en el sitio el documento del estado sigue contando como edición", async () => {
    const p = proveedor(true, { dispositivo: async () => facturaReal });
    const { c, repo } = crear(p);
    await c.procesar(imagen);
    const r = enRevision(c.estado());
    r.documento.emisor = "Otro emisor";
    await c.guardar(r.documento);
    expect(repo.guardar.mock.calls[0][0].editadoPorUsuario).toBe(true);
  });

  // 9
  it("si el repositorio rechaza, guardar rechaza y la fase sigue en revision con el documento intacto", async () => {
    const fallo = new ErrorAlmacenamiento("No se pudo guardar el documento.");
    const repo = repositorio(async () => Promise.reject(fallo));
    const p = proveedor(true, { dispositivo: async () => facturaReal });
    const { c, historial } = crear(p, repo);
    await c.procesar(imagen);
    const antes = c.estado();
    const notificaciones = historial.length;
    const editado: DocumentoExtraido = { ...facturaReal, emisor: "Editado a mano" };

    await expect(c.guardar(editado)).rejects.toBe(fallo);

    expect(c.estado()).toBe(antes);
    const r = enRevision(c.estado());
    expect(r.documento).toEqual(facturaReal);
    expect(r.procedencia).toBe("dispositivo");
    expect(historial.length).toBe(notificaciones);
    expect(editado.emisor).toBe("Editado a mano");
  });

  it("dos guardar seguidos sin esperar: un solo repositorio.guardar y ambas promesas dan el mismo registro", async () => {
    const pendiente = deferred<RegistroDocumento>();
    const repo = repositorio(() => pendiente.promesa);
    const { c } = crear(proveedor(true, { dispositivo: async () => facturaReal }), repo);
    await c.procesar(imagen);
    const documento = enRevision(c.estado()).documento;

    const primera = c.guardar(documento);
    const segunda = c.guardar(documento);
    expect(segunda).toBe(primera);
    expect(repo.guardar).toHaveBeenCalledTimes(1);

    const registro: RegistroDocumento = {
      id: "doc-unico",
      creadoEn: "2026-11-22T10:00:00.000Z",
      documento,
      validacion: { ok: true, errores: [], advertencias: [], sugerencias: [] },
      procedencia: "dispositivo",
      editadoPorUsuario: false,
    };
    pendiente.resolver(registro);
    const [r1, r2] = await Promise.all([primera, segunda]);
    expect(r1).toBe(registro);
    expect(r2).toBe(registro);
    expect(repo.guardar).toHaveBeenCalledTimes(1);
    expect(c.estado()).toEqual({ fase: "guardado", id: "doc-unico" });
  });

  it("si el guardado falla, se libera: un nuevo guardar vuelve a llamar al repositorio", async () => {
    const fallo = new ErrorAlmacenamiento("No se pudo guardar el documento.");
    const repo = repositorio();
    repo.guardar.mockImplementationOnce(async () => Promise.reject(fallo));
    const { c } = crear(proveedor(true, { dispositivo: async () => facturaReal }), repo);
    await c.procesar(imagen);
    const documento = enRevision(c.estado()).documento;

    const primera = c.guardar(documento);
    const segunda = c.guardar(documento);
    await expect(primera).rejects.toBe(fallo);
    await expect(segunda).rejects.toBe(fallo);
    expect(repo.guardar).toHaveBeenCalledTimes(1);
    expect(c.estado().fase).toBe("revision");

    const registro = await c.guardar(documento);
    expect(registro.id).toBe("doc-1");
    expect(repo.guardar).toHaveBeenCalledTimes(2);
    expect(c.estado()).toEqual({ fase: "guardado", id: "doc-1" });
  });

  it("un guardado pendiente de una revisión anterior no bloquea el de una revisión nueva", async () => {
    const pendiente = deferred<RegistroDocumento>();
    const repo = repositorio();
    repo.guardar.mockImplementationOnce(() => pendiente.promesa);
    const { c } = crear(proveedor(true, {}), repo);
    c.iniciarManual();
    const primera = c.guardar(boletaEjemplo);
    c.iniciarManual();
    const segunda = c.guardar(boletaEjemplo);
    expect(segunda).not.toBe(primera);
    expect(repo.guardar).toHaveBeenCalledTimes(2);
    await segunda;
    pendiente.rechazar(new Error("tarde"));
    await expect(primera).rejects.toThrow("tarde");
  });

  // 10
  it("iniciarManual: revision con documento vacío, sin errores, procedencia y lectura manual", () => {
    const { c, historial } = crear(proveedor(true, {}));
    c.iniciarManual();
    expect(c.estado()).toEqual({
      fase: "revision",
      documento: documentoVacio,
      validacion: { ok: true, errores: [], advertencias: [], sugerencias: [] },
      procedencia: "manual",
      lectura: "manual",
    });
    expect(historial).toHaveLength(1);
  });

  it("guardar tras iniciarManual: procedencia manual; editado según difiera del formulario vacío; revalida", async () => {
    const { c, repo } = crear(proveedor(true, {}));
    c.iniciarManual();
    await c.guardar({ ...documentoVacio });
    let enviado = repo.guardar.mock.calls[0][0];
    expect(enviado.procedencia).toBe("manual");
    expect(enviado.editadoPorUsuario).toBe(false);
    expect(enviado.validacion.ok).toBe(false); // el formulario vacío no pasa la validación al guardar

    c.iniciarManual();
    await c.guardar(boletaEjemplo);
    enviado = repo.guardar.mock.calls[1][0];
    expect(enviado.procedencia).toBe("manual");
    expect(enviado.editadoPorUsuario).toBe(true);
    expect(c.estado()).toEqual({ fase: "guardado", id: "doc-1" });
  });

  it("iniciarManual durante una lectura la abandona: el resultado tardío se ignora", async () => {
    const local = deferred<unknown>();
    const { c } = crear(proveedor(true, { dispositivo: () => local.promesa }));
    const promesa = c.procesar(imagen);
    c.iniciarManual();
    await promesa;
    local.resolver(facturaReal);
    await vaciar();
    const r = enRevision(c.estado());
    expect(r.procedencia).toBe("manual");
    expect(r.documento).toEqual(documentoVacio);
  });

  // 11
  it("procesar con una lectura en curso rechaza (leyendo y consentimiento)", async () => {
    const local = deferred<unknown>();
    const p = proveedor(true, { dispositivo: () => local.promesa });
    const { c } = crear(p);
    const primera = c.procesar(imagen);
    await expect(c.procesar(imagen)).rejects.toThrow(new Error("Ya hay una lectura en curso."));
    local.resolver(roto);
    await hasta(c, "consentimiento");
    await expect(c.procesar(imagen)).rejects.toThrow("Ya hay una lectura en curso.");
    expect(c.estado().fase).toBe("consentimiento");
    c.responderConsentimiento(false);
    await primera;
    expect(enRevision(c.estado()).lectura).toBe("revisar");
    expect(p.extraer).toHaveBeenCalledTimes(1);
  });

  it("procesar desde revision, error, manual y guardado inicia una lectura nueva", async () => {
    const extraer = jest
      .fn<Promise<unknown>, [Blob, "dispositivo" | "nube"]>()
      .mockResolvedValueOnce(facturaReal) // → revision
      .mockRejectedValueOnce(new Error("local")) // → consentimiento lectura-fallida
      .mockRejectedValueOnce(new Error("nube")) // → error
      .mockResolvedValue(facturaReal);
    const p: ProveedorIA = { disponibleLocal: jest.fn().mockResolvedValue(true), extraer };
    const { c } = crear(p);

    await c.procesar(imagen);
    expect(c.estado().fase).toBe("revision");

    let promesa = c.procesar(imagen); // desde revision
    await hasta(c, "consentimiento");
    c.responderConsentimiento(true);
    await promesa;
    expect(c.estado().fase).toBe("error");

    await c.procesar(imagen); // desde error
    expect(c.estado().fase).toBe("revision");
    await c.guardar(enRevision(c.estado()).documento);
    expect(c.estado().fase).toBe("guardado");

    await c.procesar(imagen); // desde guardado
    expect(enRevision(c.estado()).procedencia).toBe("dispositivo");

    const sinLocal: ProveedorIA = { disponibleLocal: jest.fn().mockResolvedValue(false), extraer: jest.fn() };
    const otro = crear(sinLocal).c;
    promesa = otro.procesar(imagen);
    await hasta(otro, "consentimiento");
    otro.responderConsentimiento(false);
    await promesa;
    expect(otro.estado().fase).toBe("manual");
    promesa = otro.procesar(imagen); // desde manual
    expect(otro.estado()).toEqual({ fase: "leyendo", destino: "dispositivo" });
    await hasta(otro, "consentimiento");
    otro.cancelar();
    await promesa;
  });

  // 12
  it("suscribirse notifica cada cambio y deja de hacerlo tras la baja; un oyente que lanza no rompe nada", async () => {
    const p = proveedor(true, { dispositivo: async () => facturaReal });
    const c = crearControladorFlujo({ proveedor: p, repositorio: repositorio(), hoy: () => hoy });
    const vistos: EstadoFlujo[] = [];
    const otros: EstadoFlujo[] = [];
    c.suscribirse(() => {
      throw new Error("oyente roto");
    });
    const baja = c.suscribirse((e) => vistos.push(e));
    c.suscribirse((e) => otros.push(e));

    await c.procesar(imagen);
    expect(vistos.map((e) => e.fase)).toEqual(["leyendo", "revision"]);
    expect(vistos[1]).toBe(c.estado());

    baja();
    c.reiniciar();
    expect(vistos).toHaveLength(2);
    expect(otros.map((e) => e.fase)).toEqual(["leyendo", "revision", "inicio"]);
    expect(c.estado()).toEqual({ fase: "inicio" });
  });

  it("estado() devuelve la misma referencia mientras no hay cambios", async () => {
    const { c } = crear(proveedor(true, { dispositivo: async () => facturaReal }));
    await c.procesar(imagen);
    expect(c.estado()).toBe(c.estado());
  });

  // 13
  it("responderConsentimiento sin diálogo pendiente no hace nada ni lanza", async () => {
    const { c, historial } = crear(proveedor(true, { dispositivo: async () => facturaReal }));
    expect(() => c.responderConsentimiento(true)).not.toThrow();
    expect(() => c.responderConsentimiento(false)).not.toThrow();
    expect(c.estado()).toEqual({ fase: "inicio" });
    await c.procesar(imagen);
    const antes = c.estado();
    const notificaciones = historial.length;
    c.responderConsentimiento(true);
    expect(c.estado()).toBe(antes);
    expect(historial.length).toBe(notificaciones);
  });

  // R12
  it("guardar fuera de revision rechaza sin tocar el repositorio", async () => {
    const local = deferred<unknown>();
    const { c, repo } = crear(proveedor(true, { dispositivo: () => local.promesa }));
    await expect(c.guardar(facturaReal)).rejects.toThrow(new Error("No hay un documento para guardar."));
    const promesa = c.procesar(imagen);
    await expect(c.guardar(facturaReal)).rejects.toThrow("No hay un documento para guardar.");
    local.resolver(facturaReal);
    await promesa;
    await c.guardar(facturaReal);
    expect(c.estado().fase).toBe("guardado");
    await expect(c.guardar(facturaReal)).rejects.toThrow("No hay un documento para guardar.");
    expect(repo.guardar).toHaveBeenCalledTimes(1);
  });

  it("reiniciar vuelve a inicio desde revision y abandona una lectura en curso", async () => {
    const local = deferred<unknown>();
    const p = proveedor(true, { dispositivo: () => local.promesa });
    const { c, historial } = crear(p);
    const promesa = c.procesar(imagen);
    c.reiniciar();
    expect(c.estado()).toEqual({ fase: "inicio" });
    await promesa;
    const notificaciones = historial.length;
    local.resolver(facturaReal);
    await vaciar();
    expect(c.estado()).toEqual({ fase: "inicio" });
    expect(historial.length).toBe(notificaciones);

    c.iniciarManual();
    c.reiniciar();
    expect(c.estado()).toEqual({ fase: "inicio" });
    await expect(c.guardar(facturaReal)).rejects.toThrow("No hay un documento para guardar.");
  });
});

describe("la nube falla después de una lectura local que no cuadra", () => {
  it("abre la revisión con la lectura local y el motivo", async () => {
    const p = proveedor(true, {
      dispositivo: async () => ({ ...facturaReal, neto: 25513, iva: 4186 }),
      nube: async () => Promise.reject(new Error("503 Service Unavailable")),
    });
    const { c } = crear(p);
    const promesa = c.procesar(imagen);
    await hasta(c, "consentimiento");
    c.responderConsentimiento(true);
    await promesa;
    expect(c.estado()).toMatchObject({ fase: "revision", procedencia: "dispositivo", falloNube: "LECTURA_FALLIDA_NUBE" });
  });
});
