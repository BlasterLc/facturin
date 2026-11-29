import { crearAlmacenIALocal } from "../src/lib/almacenIALocal";

function preparar(disponibilidad = "downloadable") {
  let terminar: () => void = () => {};
  let fallar: (e: Error) => void = () => {};
  let avanzar: (f: number) => void = () => {};
  const deps = {
    consultar: jest.fn(async (): Promise<string | undefined> => disponibilidad),
    activar: jest.fn(
      (onProgreso: (f: number) => void) =>
        new Promise<void>((resolver, rechazar) => {
          avanzar = onProgreso;
          terminar = resolver;
          fallar = rechazar;
        }),
    ),
  };
  return {
    deps,
    almacen: crearAlmacenIALocal(deps),
    avanzar: (f: number) => avanzar(f),
    terminar: () => terminar(),
    fallar: (e: Error) => fallar(e),
  };
}

test("la descarga sigue visible para quien consulte después", async () => {
  const { almacen, avanzar } = preparar();
  void almacen.activar();
  avanzar(0.4);
  await almacen.actualizar();
  expect(almacen.estado()).toMatchObject({ disponibilidad: "downloading", progreso: 0.4, consultado: true });
});

test("no inicia dos descargas a la vez", () => {
  const { almacen, deps } = preparar();
  void almacen.activar();
  void almacen.activar();
  expect(deps.activar).toHaveBeenCalledTimes(1);
});

test("una consulta en curso no pisa una descarga que empezó mientras tanto", async () => {
  const { almacen } = preparar();
  const consulta = almacen.actualizar();
  void almacen.activar();
  await consulta;
  expect(almacen.estado().disponibilidad).toBe("downloading");
});

test("al terminar vuelve a consultar y avisa a los oyentes", async () => {
  const { almacen, terminar } = preparar("available");
  const oyente = jest.fn();
  almacen.suscribirse(oyente);
  const activacion = almacen.activar();
  terminar();
  await activacion;
  expect(almacen.estado()).toMatchObject({ disponibilidad: "available", progreso: null, error: null });
  expect(oyente).toHaveBeenCalled();
});

test("si falla, guarda el error y permite reintentar", async () => {
  const { almacen, fallar, deps } = preparar();
  const activacion = almacen.activar();
  fallar(new Error("sin espacio"));
  await activacion;
  expect(almacen.estado()).toMatchObject({ error: "sin espacio", progreso: null });
  void almacen.activar();
  expect(deps.activar).toHaveBeenCalledTimes(2);
});
