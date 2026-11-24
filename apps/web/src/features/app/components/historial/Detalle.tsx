"use client";

import { validarDocumento, type DocumentoExtraido, type RegistroDocumento } from "@facturin/core";
import { ChevronLeft, Download, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { obtenerRepositorio } from "../../../../lib/controlador";
import { useUrlObjeto } from "../../hooks/useUrlObjeto";
import { descargarCsv } from "../../lib/csv";
import { estadoValidacion, fecha, numero, pesos, rut, textoHallazgo } from "../../lib/formato";
import { textoCategoria, textoTipo } from "../../lib/textos";
import { RUTA_HISTORIAL } from "../../rutas";
import { FotoDocumento } from "../FotoDocumento";
import { FormularioDocumento } from "../FormularioDocumento";
import { Contenido, Marco } from "../Marco";
import { Aviso, Boton, clasesBoton, Estado, Origen } from "../ui";

type Carga = { tipo: "cargando" } | { tipo: "listo"; registro: RegistroDocumento } | { tipo: "no-existe" } | { tipo: "error"; mensaje: string };

export function Detalle({ id }: { id: string | null }) {
  const [carga, setCarga] = useState<Carga>({ tipo: "cargando" });
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    if (!id) {
      setCarga({ tipo: "no-existe" });
      return;
    }
    obtenerRepositorio()
      .obtener(id)
      .then(
        (registro) => setCarga(registro ? { tipo: "listo", registro } : { tipo: "no-existe" }),
        (e: unknown) => setCarga({ tipo: "error", mensaje: e instanceof Error ? e.message : String(e) }),
      );
  }, [id]);

  if (carga.tipo !== "listo") {
    return (
      <Marco seccion="historial">
        <Contenido className="gap-6">
          <VolverAlHistorial />
          {carga.tipo === "cargando" && <p className="text-sm text-ink2">Cargando el documento…</p>}
          {carga.tipo === "error" && <Aviso tipo="error">{carga.mensaje}</Aviso>}
          {carga.tipo === "no-existe" && (
            <div className="flex flex-col items-start gap-4">
              <h1 className="text-2xl font-medium">No encontramos este documento</h1>
              <p className="text-sm text-ink2">Puede que se haya eliminado. Vuelve al historial para ver los que tienes guardados.</p>
              <Link href={RUTA_HISTORIAL} className={clasesBoton("primario")}>
                Ir al historial
              </Link>
            </div>
          )}
        </Contenido>
      </Marco>
    );
  }

  return editando ? (
    <Edicion
      registro={carga.registro}
      onCancelar={() => setEditando(false)}
      onGuardado={(registro) => {
        setCarga({ tipo: "listo", registro });
        setEditando(false);
      }}
    />
  ) : (
    <Lectura registro={carga.registro} onEditar={() => setEditando(true)} />
  );
}

function VolverAlHistorial() {
  return (
    <Link
      href={RUTA_HISTORIAL}
      className="-ml-1 inline-flex h-11 items-center gap-1 self-start rounded-lg text-sm font-medium text-ink2 hover:text-ink md:h-auto"
    >
      <ChevronLeft size={20} aria-hidden="true" />
      Historial
    </Link>
  );
}

function Lectura({ registro, onEditar }: { registro: RegistroDocumento; onEditar: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const urlImagen = useUrlObjeto(registro.imagen);
  const d = registro.documento;
  const v = registro.validacion;
  const estado = estadoValidacion(v);

  async function eliminar() {
    if (!window.confirm("¿Eliminar este documento del historial? No se puede deshacer.")) return;
    setEliminando(true);
    try {
      await obtenerRepositorio().eliminar(registro.id);
      router.push(RUTA_HISTORIAL);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setEliminando(false);
    }
  }

  const exportar = () => descargarCsv([registro], `facturin-${d.folio ?? registro.id.slice(0, 8)}`);

  return (
    <Marco seccion="historial">
      <Contenido className="gap-6 md:pt-8">
        <VolverAlHistorial />

        <div className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-end md:justify-between">
          <div className="flex flex-col gap-3 md:gap-2">
            <h1 className="font-display text-[28px] leading-[1.1] font-medium tracking-[-0.02em] md:text-[40px] md:leading-[1.05]">
              {d.emisor ?? "Sin proveedor"}
            </h1>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-ink2">
                {textoTipo(d.tipoDocumento)}
                {d.folio && <span className="ml-1 font-mono text-[13px]">N° {d.folio}</span>} · {fecha(d.fecha)}
              </span>
              <Estado estado={estado} />
              <Origen origen={registro.procedencia} leido />
            </div>
          </div>
          <div className="hidden items-center gap-2 md:flex">
            <Boton variante="peligro" disabled={eliminando} onClick={() => void eliminar()}>
              Eliminar
            </Boton>
            <Boton onClick={exportar}>
              <Download size={20} aria-hidden="true" />
              Exportar CSV
            </Boton>
            <Boton variante="primario" className="px-6" onClick={onEditar}>
              Editar datos
            </Boton>
          </div>
        </div>

        <div className="rounded-xl border border-border p-4 md:hidden">
          <span className="text-[13px] text-ink2">Total</span>
          <p className="num text-5xl leading-none font-medium tracking-[-0.02em]">{pesos(d.total)}</p>
        </div>

        {error && <Aviso tipo="error">{error}</Aviso>}

        <div className="flex flex-col gap-6 md:flex-row md:flex-wrap md:items-start md:gap-8">
          {urlImagen && <FotoDocumento url={urlImagen} className="md:max-w-[380px] md:flex-[1_1_320px]" />}

          <div className="flex min-w-0 flex-col gap-8 md:flex-[999_1_560px]">
            <Bloque titulo="Datos del documento">
              <dl className="flex flex-col rounded-xl border border-border md:grid md:grid-cols-[repeat(auto-fit,minmax(200px,1fr))] md:gap-x-6 md:gap-y-5 md:p-5">
                <Dato etiqueta="Proveedor" className="max-md:hidden">
                  {d.emisor ?? "—"}
                </Dato>
                <Dato etiqueta="RUT" mono>
                  {rut(d.rutEmisor)}
                </Dato>
                <Dato etiqueta="N° de folio" mono className="max-md:hidden">
                  {d.folio ?? "—"}
                </Dato>
                <Dato etiqueta="Fecha" className="max-md:hidden">
                  {fecha(d.fecha)}
                </Dato>
                <Dato etiqueta="Receptor">{d.receptor ?? "—"}</Dato>
                <Dato etiqueta="Tipo" className="md:hidden">
                  {textoTipo(d.tipoDocumento)}
                </Dato>
                <Dato etiqueta="Categoría">{textoCategoria(d.categoria)}</Dato>
                <Dato etiqueta="Guardado">
                  {fecha(registro.creadoEn.slice(0, 10))}
                  {registro.editadoPorUsuario && <span className="text-ink2"> · editado</span>}
                </Dato>
              </dl>
            </Bloque>

            <Bloque titulo="Ítems">
              {d.items.length === 0 ? (
                <p className="rounded-xl border border-border px-4 py-6 text-center text-sm text-ink2">Este documento no tiene ítems.</p>
              ) : (
                <ItemsLectura documento={d} />
              )}
            </Bloque>

            <Bloque titulo="Montos">
              <MontosLectura documento={d} />
              {estado === "cuadra" ? (
                <p className="text-[13px] text-ink2">Todo cuadra: los ítems suman el neto, y neto más IVA da el total.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {v.errores.map((h, i) => (
                    <Aviso key={`e${i}`} tipo="error">
                      {textoHallazgo(h)}
                    </Aviso>
                  ))}
                  {v.advertencias.map((h, i) => (
                    <Aviso key={`a${i}`} tipo="advertencia">
                      {textoHallazgo(h)}
                    </Aviso>
                  ))}
                </div>
              )}
            </Bloque>
          </div>
        </div>

        <div className="flex flex-col gap-2 md:hidden">
          <Boton variante="primario" tamano="grande" onClick={onEditar}>
            Editar datos
          </Boton>
          <Boton onClick={exportar}>
            <Download size={20} aria-hidden="true" />
            Exportar CSV
          </Boton>
          <Boton variante="peligro" disabled={eliminando} onClick={() => void eliminar()}>
            <Trash2 size={18} aria-hidden="true" />
            Eliminar documento
          </Boton>
        </div>
      </Contenido>
    </Marco>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl leading-tight font-medium tracking-[-0.005em]">{titulo}</h2>
      {children}
    </section>
  );
}

function Dato({ etiqueta, mono = false, className = "", children }: { etiqueta: string; mono?: boolean; className?: string; children: ReactNode }) {
  return (
    <div
      className={`flex ${className} justify-between gap-3 border-b border-border px-4 py-3 last:border-b-0 md:flex-col md:justify-start md:gap-0 md:border-0 md:p-0`}
    >
      <dt className="text-sm text-ink2 md:text-[13px]">{etiqueta}</dt>
      <dd className={`text-right md:text-left ${mono ? "font-mono text-[13px]" : "text-sm"}`}>{children}</dd>
    </div>
  );
}

function ItemsLectura({ documento }: { documento: DocumentoExtraido }) {
  const th = "border-b border-border px-4 py-2.5 text-[13px] font-medium whitespace-nowrap text-ink2";
  const td = "border-b border-border px-4 py-3 text-sm whitespace-nowrap num";
  return (
    <>
      <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
        <table className="w-full min-w-[640px] border-collapse [&_tbody_tr:last-child_td]:border-b-0">
          <thead>
            <tr>
              <th scope="col" className={`${th} text-left`}>
                Código
              </th>
              <th scope="col" className={`${th} w-full text-left`}>
                Descripción
              </th>
              <th scope="col" className={`${th} text-right`}>
                Cant.
              </th>
              <th scope="col" className={`${th} text-right`}>
                Precio
              </th>
              <th scope="col" className={`${th} text-right`}>
                Subtotal
              </th>
              <th scope="col" className={`${th} text-right`}>
                Desc.
              </th>
              <th scope="col" className={`${th} text-right`}>
                Neto línea
              </th>
            </tr>
          </thead>
          <tbody>
            {documento.items.map((it, i) => (
              <tr key={i}>
                <td className={`${td} font-mono !text-xs`}>{it.codigo ?? ""}</td>
                <td className={`${td} whitespace-normal`}>{it.descripcion}</td>
                <td className={`${td} text-right`}>{numero(it.cantidad)}</td>
                <td className={`${td} text-right`}>{pesos(it.precioUnitario)}</td>
                <td className={`${td} text-right`}>{pesos(it.subtotal)}</td>
                <td className={`${td} text-right`}>{pesos(it.descuento)}</td>
                <td className={`${td} text-right font-medium`}>{pesos(it.netoLinea)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-col rounded-xl border border-border md:hidden">
        {documento.items.map((it, i) => (
          <li key={i} className="flex justify-between gap-3 border-b border-border px-4 py-3 last:border-b-0">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[15px] leading-snug font-medium">{it.descripcion}</span>
              <span className="num text-[13px] leading-snug text-ink2">
                {numero(it.cantidad) || "?"} × {pesos(it.precioUnitario)}
                {it.descuento ? ` · descuento ${pesos(it.descuento)}` : ""}
                {it.codigo && (
                  <>
                    {" "}
                    · código <span className="font-mono text-xs">{it.codigo}</span>
                  </>
                )}
              </span>
            </span>
            <span className="num text-base font-medium whitespace-nowrap">{pesos(it.netoLinea ?? it.subtotal)}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function MontosLectura({ documento: d }: { documento: DocumentoExtraido }) {
  const filas: Array<{ etiqueta: string; valor: number | null }> = [
    { etiqueta: "Neto", valor: d.neto },
    { etiqueta: "IVA (19%)", valor: d.iva },
    ...(d.exento ? [{ etiqueta: "Exento", valor: d.exento }] : []),
    ...(d.depositoEnvases ? [{ etiqueta: "Depósito de envases", valor: d.depositoEnvases }] : []),
    ...d.impuestosAdicionales.map((imp) => ({ etiqueta: imp.nombre, valor: imp.monto })),
  ];
  return (
    <>
      <div className="hidden flex-wrap items-center justify-between gap-6 rounded-xl border border-border p-5 md:flex">
        <div className="flex flex-wrap gap-8">
          {filas.map((f) => (
            <div key={f.etiqueta} className="flex flex-col gap-1">
              <span className="text-[13px] text-ink2">{f.etiqueta}</span>
              <span className="num text-xl leading-tight font-medium">{pesos(f.valor)}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="text-[13px] text-ink2">Total</span>
          <span className="num text-5xl leading-none font-medium tracking-[-0.02em]">{pesos(d.total)}</span>
        </div>
      </div>
      <dl className="flex flex-col rounded-xl border border-border md:hidden">
        {filas.map((f) => (
          <div key={f.etiqueta} className="flex justify-between gap-3 border-b border-border px-4 py-3">
            <dt className="text-sm text-ink2">{f.etiqueta}</dt>
            <dd className="num text-base font-medium">{pesos(f.valor)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-3 px-4 py-3">
          <dt className="text-sm font-medium">Total</dt>
          <dd className="num text-xl font-medium">{pesos(d.total)}</dd>
        </div>
      </dl>
    </>
  );
}

function Edicion({
  registro,
  onCancelar,
  onGuardado,
}: {
  registro: RegistroDocumento;
  onCancelar: () => void;
  onGuardado: (registro: RegistroDocumento) => void;
}) {
  const [documento, setDocumento] = useState(registro.documento);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const validacion = useMemo(() => validarDocumento(documento), [documento]);
  const urlImagen = useUrlObjeto(registro.imagen);
  const editado = documento !== registro.documento;

  const cancelar = () => {
    if (!editado || window.confirm("¿Descartar los cambios que hiciste?")) onCancelar();
  };

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      onGuardado(await obtenerRepositorio().actualizar(registro.id, { documento, validacion, editadoPorUsuario: true }));
    } catch (e) {
      setError(`${e instanceof Error ? e.message : String(e)} Tus cambios siguen aquí: puedes intentar de nuevo.`);
      setGuardando(false);
    }
  }

  return (
    <Marco seccion="historial" navegacion="ninguna">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 pt-2 pb-40 md:px-12 md:pt-8 md:pb-12">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 md:gap-3">
            <button
              type="button"
              aria-label="Volver al detalle"
              onClick={cancelar}
              className="-ml-3 flex size-11 items-center justify-center rounded-lg md:ml-0 md:size-10 md:border md:border-border-strong"
            >
              <ChevronLeft size={24} aria-hidden="true" className="md:size-5" />
            </button>
            <h1 className="text-2xl leading-tight font-medium tracking-[-0.01em] md:font-display md:text-[40px] md:leading-[1.05] md:tracking-[-0.02em]">
              Editar documento
            </h1>
            <span className="ml-2 hidden md:inline-flex">
              <Estado estado={estadoValidacion(validacion)} />
            </span>
          </div>
          <div className="hidden items-center gap-2 md:flex">
            <Boton variante="fantasma" onClick={cancelar}>
              Cancelar
            </Boton>
            <Boton variante="primario" className="px-6" disabled={guardando} onClick={() => void guardar()}>
              {guardando ? "Guardando…" : "Guardar cambios"}
            </Boton>
          </div>
        </header>

        {error && <Aviso tipo="error">{error}</Aviso>}

        <div className="flex flex-col gap-6 md:flex-row md:flex-wrap md:items-start md:gap-8">
          {urlImagen && <FotoDocumento url={urlImagen} className="md:max-w-[420px] md:flex-[1_1_360px]" />}
          <div className="min-w-0 md:flex-[999_1_560px]">
            <FormularioDocumento documento={documento} onCambiar={setDocumento} validacion={validacion} />
          </div>
        </div>

        <div className="vidrio fixed inset-x-0 bottom-0 z-20 flex flex-col gap-1 px-4 pt-3 pb-4 shadow-vidrio md:hidden">
          <Boton variante="primario" tamano="grande" disabled={guardando} onClick={() => void guardar()}>
            {guardando ? "Guardando…" : "Guardar cambios"}
          </Boton>
          <Boton variante="fantasma" onClick={cancelar}>
            Cancelar
          </Boton>
        </div>
      </div>
    </Marco>
  );
}
