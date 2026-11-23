import "fake-indexeddb/auto";
import { ErrorAlmacenamiento } from "@facturin/core";
import type { NuevoRegistro } from "@facturin/core";
import { boletaEjemplo, facturaReal } from "../../../packages/core/test/fixtures/documentos";
import { crearRepositorioIndexedDB } from "../src/data/repositorioIndexedDB";

const validacion = { ok: true, errores: [], advertencias: [], sugerencias: [] };
const nuevo = (extra: Partial<NuevoRegistro> = {}): NuevoRegistro => ({
  documento: facturaReal,
  validacion,
  procedencia: "dispositivo",
  editadoPorUsuario: false,
  ...extra,
});

let contador = 0;
const crear = () => crearRepositorioIndexedDB(`prueba-${++contador}-${Math.random()}`);

describe("repositorio IndexedDB", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test("guardar devuelve id UUID y creadoEn ISO; obtener lo devuelve igual", async () => {
    const repo = crear();
    const r = await repo.guardar(nuevo());
    expect(r.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(new Date(r.creadoEn).toISOString()).toBe(r.creadoEn);
    expect(await repo.obtener(r.id)).toEqual(r);
    expect(Object.keys(r)).not.toContain("orden");
    expect(await repo.obtener("no-existe")).toBeNull();
  });

  test("listar devuelve los más recientes primero", async () => {
    const repo = crear();
    jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "setTimeout", "queueMicrotask"] });
    jest.setSystemTime(new Date("2025-01-01T10:00:00Z"));
    const a = await repo.guardar(nuevo());
    jest.setSystemTime(new Date("2025-01-01T11:00:00Z"));
    const b = await repo.guardar(nuevo());
    expect((await repo.listar()).map((r) => r.id)).toEqual([b.id, a.id]);
  });

  test("con el mismo milisegundo, el orden es determinista (último guardado primero)", async () => {
    const repo = crear();
    jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "setTimeout", "queueMicrotask"] });
    jest.setSystemTime(new Date("2025-01-01T10:00:00Z"));
    const ids: string[] = [];
    for (let i = 0; i < 6; i++) ids.push((await repo.guardar(nuevo())).id);
    expect((await repo.listar()).map((r) => r.id)).toEqual([...ids].reverse());
  });

  test("filtra por procedencia, emisor y rango de fechas", async () => {
    const repo = crear();
    const a = await repo.guardar(nuevo({ procedencia: "dispositivo" }));
    const b = await repo.guardar(
      nuevo({ procedencia: "nube", documento: { ...boletaEjemplo, emisor: "Otra Tienda", fecha: "2024-09-15" } }),
    );
    const c = await repo.guardar(
      nuevo({ procedencia: "manual", documento: { ...boletaEjemplo, emisor: null, fecha: null } }),
    );
    const ids = async (f: Parameters<typeof repo.listar>[0]) => (await repo.listar(f)).map((r) => r.id).sort();

    expect(await ids({ procedencia: "nube" })).toEqual([b.id]);
    expect(await ids({ emisor: "DISTRIBUIDORA" })).toEqual([a.id]);
    expect(await ids({ emisor: "tienda" })).toEqual([b.id]);
    expect(await ids({ emisor: "zzz" })).toEqual([]);
    expect(await ids({ desde: "2024-08-01" })).toEqual([b.id]);
    expect(await ids({ hasta: "2024-08-01" })).toEqual([a.id]);
    expect(await ids({ desde: "2024-07-29", hasta: "2024-09-15" })).toEqual([a.id, b.id].sort());
    expect(await ids({})).toEqual([a.id, b.id, c.id].sort());
  });

  test("contarPorProcedencia devuelve ceros donde no hay registros", async () => {
    const repo = crear();
    expect(await repo.contarPorProcedencia()).toEqual({ dispositivo: 0, nube: 0, manual: 0 });
    await repo.guardar(nuevo({ procedencia: "nube" }));
    await repo.guardar(nuevo({ procedencia: "nube" }));
    await repo.guardar(nuevo({ procedencia: "manual" }));
    expect(await repo.contarPorProcedencia()).toEqual({ dispositivo: 0, nube: 2, manual: 1 });
  });

  test("actualizar cambia solo lo indicado y conserva id, creadoEn, procedencia e imagen", async () => {
    const repo = crear();
    const imagen = new Blob(["abc"], { type: "image/png" });
    const r = await repo.guardar(nuevo({ imagen, procedencia: "nube" }));
    const doc = { ...facturaReal, emisor: "Nuevo Emisor" };
    const act = await repo.actualizar(r.id, { documento: doc, editadoPorUsuario: true });
    expect(act.documento.emisor).toBe("Nuevo Emisor");
    expect(act.editadoPorUsuario).toBe(true);
    expect(act.id).toBe(r.id);
    expect(act.creadoEn).toBe(r.creadoEn);
    expect(act.procedencia).toBe("nube");
    expect(act.validacion).toEqual(validacion);
    expect(act.imagen?.size).toBe(3);
    expect(await repo.obtener(r.id)).toEqual(act);
  });

  test("actualizar un id inexistente rechaza con ErrorAlmacenamiento", async () => {
    const repo = crear();
    await expect(repo.actualizar("no-existe", { editadoPorUsuario: true })).rejects.toBeInstanceOf(
      ErrorAlmacenamiento,
    );
  });

  test("eliminar quita el registro; eliminar uno inexistente no falla", async () => {
    const repo = crear();
    const r = await repo.guardar(nuevo());
    await repo.eliminar(r.id);
    expect(await repo.obtener(r.id)).toBeNull();
    await expect(repo.eliminar("no-existe")).resolves.toBeUndefined();
  });

  test("la imagen se recupera con el mismo size y type; sin imagen no aparece", async () => {
    const repo = crear();
    const imagen = new Blob([new Uint8Array([1, 2, 3, 4, 5])], { type: "image/jpeg" });
    const r = await repo.guardar(nuevo({ imagen }));
    const leido = await repo.obtener(r.id);
    expect(leido?.imagen).toBeInstanceOf(Blob);
    expect(leido?.imagen?.size).toBe(5);
    expect(leido?.imagen?.type).toBe("image/jpeg");
    expect(new Uint8Array(await leido!.imagen!.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4, 5]));

    const sin = await repo.guardar(nuevo());
    expect("imagen" in (await repo.obtener(sin.id))!).toBe(false);
    expect((await repo.listar()).find((x) => x.id === sin.id)).not.toHaveProperty("imagen");
  });

  describe("almacenamiento no disponible", () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, "indexedDB")!;
    afterEach(() => Object.defineProperty(globalThis, "indexedDB", original));
    const poner = (valor: unknown) =>
      Object.defineProperty(globalThis, "indexedDB", { value: valor, configurable: true, writable: true });

    const comprobar = async (repo: ReturnType<typeof crear>) => {
      const error = await repo.guardar(nuevo()).catch((e) => e);
      expect(error).toBeInstanceOf(ErrorAlmacenamiento);
      expect(error.message).toBe("No se pudo acceder al almacenamiento del navegador.");
      await expect(repo.listar()).rejects.toBeInstanceOf(ErrorAlmacenamiento);
    };

    test("open lanza", async () => {
      poner({ open: () => { throw new Error("bloqueado"); } });
      await comprobar(crear());
    });

    test("open falla con evento de error", async () => {
      poner({
        open: () => {
          const req: { onerror?: () => void; error: Error } = { error: new Error("fallo") };
          setTimeout(() => req.onerror?.(), 0);
          return req;
        },
      });
      await comprobar(crear());
    });

    test("indexedDB no definido", async () => {
      poner(undefined);
      await comprobar(crear());
    });
  });
});
