"use client";

import { textoHallazgo } from "../../lib/hallazgo";
import { fechaLocal, validarDocumento, type AlertaAlza, type DocumentoExtraido, type RegistroDocumento } from "@facturin/core";
import { Check, ChevronLeft, Download, FileSpreadsheet, PackageX, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { obtenerRepositorio } from "../../../../lib/controlador";
import { useExportarExcel } from "../../hooks/useExportarExcel";
import { usePagos } from "../../hooks/usePagos";
import { useResultadoGuardado } from "../../hooks/useResultadoGuardado";
import { useTextos } from "../../hooks/useTextos";
import type { Textos } from "../../idiomas";
import { useUrlObjeto } from "../../hooks/useUrlObjeto";
import { descargarCsv } from "../../lib/csv";
import { estadoValidacion, fecha, numero, pesos, rut } from "../../lib/formato";
import { estadoRecepcion } from "../../lib/recepcion";
import { textoCategoria, textoTipo } from "../../lib/textos";
import { diasHasta } from "../../lib/vencimiento";
import { RUTA_HISTORIAL } from "../../rutas";
import { AntesDeFirmar } from "../flujo/AntesDeFirmar";
import { PagoYPrecios } from "../flujo/PagoYPrecios";
import { ResultadoGuardado } from "../flujo/ResultadoGuardado";
import { llenar } from "../flujo/Piezas";
import { FotoDocumento } from "../FotoDocumento";
import { FormularioDocumento } from "../FormularioDocumento";
import { Contenido, Marco } from "../Marco";
import { Aviso, Boton, clasesBoton, Estado, Origen } from "../ui";

type Carga = { tipo: "cargando" } | { tipo: "listo"; registro: RegistroDocumento } | { tipo: "no-existe" } | { tipo: "error"; mensaje: string };

type Vista = null | "contar" | "plazo" | "precios";

export function Detalle({ id }: { id: string | null }) {
  const { t } = useTextos();
  const [carga, setCarga] = useState<Carga>({ tipo: "cargando" });
  const [editando, setEditando] = useState(false);
  const [vista, setVista] = useState<Vista>(null);
  const alzas = useResultadoGuardado(id);

  const leer = useCallback(() => {
    if (!id) {
      setCarga({ tipo: "no-existe" });
      return Promise.resolve();
    }
    return obtenerRepositorio()
      .obtener(id)
      .then(
        (registro) => setCarga(registro ? { tipo: "listo", registro } : { tipo: "no-existe" }),
        (e: unknown) => setCarga({ tipo: "error", mensaje: e instanceof Error ? e.message : String(e) }),
      );
  }, [id]);

  useEffect(() => {
    void leer();
  }, [leer]);

  /** Vuelve a leer el registro sin pasar por "Cargando": las tarjetas se actualizan en el lugar. */
  const recargar = () => void leer();

  if (carga.tipo !== "listo") {
    return (
      <Marco seccion="historial">
        <Contenido className="gap-6">
          <VolverAlHistorial />
          {carga.tipo === "cargando" && <p className="text-sm text-ink2">{t.detalle.cargando}</p>}
          {carga.tipo === "error" && <Aviso tipo="error">{carga.mensaje}</Aviso>}
          {carga.tipo === "no-existe" && (
            <div className="flex flex-col items-start gap-4">
              <h1 className="text-2xl font-medium">{t.detalle.noEncontrado}</h1>
              <p className="text-sm text-ink2">{t.detalle.noEncontradoTexto}</p>
              <Link href={RUTA_HISTORIAL} className={clasesBoton("primario")}>
                {t.detalle.irHistorial}
              </Link>
            </div>
          )}
        </Contenido>
      </Marco>
    );
  }

  if (vista !== null && id) {
    const cerrar = () => {
      setVista(null);
      recargar();
    };
    return (
      <Marco seccion="historial" sinBarraInferior>
        <div className="mx-auto w-full max-w-[1200px] px-4 pt-4 md:px-12 md:pt-8">
          <button
            type="button"
            onClick={cerrar}
            className="-ml-1 inline-flex h-11 items-center gap-1 rounded-lg text-sm font-medium text-ink2 hover:text-ink md:h-auto"
          >
            <ChevronLeft size={20} aria-hidden="true" />
            {t.detalle.volverDetalle}
          </button>
        </div>
        {vista === "contar" && <AntesDeFirmar id={id} onTerminar={cerrar} modo="detalle" />}
        {vista === "plazo" && <PagoYPrecios id={id} onTerminar={cerrar} modo="detalle" />}
        {vista === "precios" && <ResultadoGuardado id={id} onSeguir={() => setVista(null)} modo="detalle" />}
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
        void alzas.recargar();
      }}
    />
  ) : (
    <Lectura
      registro={carga.registro}
      alertas={alzas.resultado?.alertas ?? []}
      onEditar={() => setEditando(true)}
      onRecargar={recargar}
      onVista={setVista}
    />
  );
}

function VolverAlHistorial() {
  const { t } = useTextos();
  return (
    <Link
      href={RUTA_HISTORIAL}
      className="-ml-1 inline-flex h-11 items-center gap-1 self-start rounded-lg text-sm font-medium text-ink2 hover:text-ink md:h-auto"
    >
      <ChevronLeft size={20} aria-hidden="true" />
      {t.navegacion.historial}
    </Link>
  );
}

function Lectura({
  registro,
  alertas,
  onEditar,
  onRecargar,
  onVista,
}: {
  registro: RegistroDocumento;
  alertas: AlertaAlza[];
  onEditar: () => void;
  onRecargar: () => void;
  onVista: (v: Vista) => void;
}) {
  const { t, idioma } = useTextos();
  const excel = useExportarExcel();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const urlImagen = useUrlObjeto(registro.imagen);
  const d = registro.documento;
  const v = registro.validacion;
  const estado = estadoValidacion(v);

  async function eliminar() {
    if (!window.confirm(t.detalle.eliminarPregunta)) return;
    setEliminando(true);
    try {
      await obtenerRepositorio().eliminar(registro.id);
      router.push(RUTA_HISTORIAL);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setEliminando(false);
    }
  }

  const nombreArchivo = `facturin-${d.folio ?? registro.id.slice(0, 8)}`;
  const exportarCsv = () => descargarCsv([registro], nombreArchivo);
  const exportarExcel = () => void excel.exportar([registro], nombreArchivo);
  const esFactura = d.tipoDocumento === "factura";
  const botonesExportar = (
    <>
      <Boton variante="primario" disabled={excel.generando} onClick={exportarExcel} className="max-md:w-full">
        <FileSpreadsheet size={20} aria-hidden="true" />
        {excel.generando ? t.excel.generando : t.excel.exportar}
      </Boton>
      <Boton onClick={exportarCsv} className="max-md:w-full">
        <Download size={20} aria-hidden="true" />
        {t.excel.csv}
      </Boton>
    </>
  );

  return (
    <Marco seccion="historial">
      <Contenido className="gap-6 md:pt-8">
        <VolverAlHistorial />

        <div className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-end md:justify-between">
          <div className="flex flex-col gap-3 md:gap-2">
            <h1 className="font-display text-[28px] leading-[1.1] font-medium tracking-[-0.02em] md:text-[40px] md:leading-[1.05]">
              {d.emisor ?? t.comun.sinProveedor}
            </h1>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-ink2">
                {textoTipo(d.tipoDocumento, t)}
                {d.folio && (
                  <span className="ml-1 font-mono text-[13px]">
                    {t.guardado.folio} {d.folio}
                  </span>
                )}{" "}
                · {fecha(d.fecha, t.comun.sinFecha)}
              </span>
              <Estado estado={estado} />
              <Origen origen={registro.procedencia} leido />
            </div>
          </div>
          <div className="hidden items-center gap-2 md:flex">
            <Boton variante="peligro" disabled={eliminando} onClick={() => void eliminar()}>
              {t.detalle.eliminar}
            </Boton>
            {botonesExportar}
            <Boton className="px-6" onClick={onEditar}>
              {t.detalle.editarDatos}
            </Boton>
          </div>
        </div>

        <div className="rounded-xl border border-border p-4 md:hidden">
          <span className="text-[13px] text-ink2">{t.campos.total}</span>
          <p className="num text-5xl leading-none font-medium tracking-[-0.02em]">{pesos(d.total)}</p>
        </div>

        {error && <Aviso tipo="error">{error}</Aviso>}
        {excel.fallo && <Aviso tipo="error">{t.excel.error}</Aviso>}

        <div className="flex flex-col gap-6 md:flex-row md:flex-wrap md:items-start md:gap-8">
          {urlImagen && <FotoDocumento url={urlImagen} className="md:max-w-[380px] md:flex-[1_1_320px]" />}

          <div className="flex min-w-0 flex-col gap-8 md:flex-[999_1_560px]">
            {esFactura && (
              <Bloque titulo={t.detalle.recepcionYPago}>
                <RecepcionYPago registro={registro} onRecargar={onRecargar} onVista={onVista} />
              </Bloque>
            )}

            {esFactura && alertas.length > 0 && (
              <Bloque titulo={t.detalle.alzasTitulo}>
                <ul className="flex flex-col rounded-xl border border-border">
                  {alertas.map((a) => (
                    <li key={a.clave} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border px-4 py-3 last:border-b-0">
                      <span className="min-w-0 text-[15px] leading-snug font-medium">{a.descripcion}</span>
                      <span className="num text-sm whitespace-nowrap text-attn">
                        {pesos(a.costoAnterior)} → {pesos(a.costoNuevo)} · +{numero(a.variacionPct)}%
                      </span>
                    </li>
                  ))}
                </ul>
                <Boton onClick={() => onVista("precios")} className="self-start">
                  {t.detalle.verPrecios}
                </Boton>
              </Bloque>
            )}

            <Bloque titulo={t.formulario.datos}>
              <dl className="flex flex-col rounded-xl border border-border md:grid md:grid-cols-[repeat(auto-fit,minmax(200px,1fr))] md:gap-x-6 md:gap-y-5 md:p-5">
                <Dato etiqueta={t.campos.proveedor} className="max-md:hidden">
                  {d.emisor ?? "—"}
                </Dato>
                <Dato etiqueta={t.campos.rut} mono>
                  {rut(d.rutEmisor)}
                </Dato>
                <Dato etiqueta={t.campos.folio} mono className="max-md:hidden">
                  {d.folio ?? "—"}
                </Dato>
                <Dato etiqueta={t.campos.fecha} className="max-md:hidden">
                  {fecha(d.fecha, t.comun.sinFecha)}
                </Dato>
                <Dato etiqueta={t.campos.receptor}>{d.receptor ?? "—"}</Dato>
                <Dato etiqueta={t.campos.tipo} className="md:hidden">
                  {textoTipo(d.tipoDocumento, t)}
                </Dato>
                <Dato etiqueta={t.campos.categoria}>{textoCategoria(d.categoria, t)}</Dato>
                <Dato etiqueta={t.detalle.guardado}>
                  {fecha(fechaLocal(new Date(registro.creadoEn)), t.comun.sinFecha)}
                  {registro.editadoPorUsuario && <span className="text-ink2"> · {t.detalle.editado}</span>}
                </Dato>
              </dl>
            </Bloque>

            <Bloque titulo={t.formulario.items}>
              {d.items.length === 0 ? (
                <p className="rounded-xl border border-border px-4 py-6 text-center text-sm text-ink2">{t.detalle.sinItemsDoc}</p>
              ) : (
                <ItemsLectura documento={d} />
              )}
            </Bloque>

            <Bloque titulo={t.formulario.montos}>
              <MontosLectura documento={d} />
              {estado === "cuadra" ? (
                <p className="text-[13px] text-ink2">{textoCuadra(d, t)}</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {v.errores.map((h, i) => (
                    <Aviso key={`e${i}`} tipo="error">
                      {textoHallazgo(h, idioma)}
                    </Aviso>
                  ))}
                  {v.advertencias.map((h, i) => (
                    <Aviso key={`a${i}`} tipo="advertencia">
                      {textoHallazgo(h, idioma)}
                    </Aviso>
                  ))}
                </div>
              )}
            </Bloque>
          </div>
        </div>

        <div className="flex flex-col gap-2 md:hidden">
          {botonesExportar}
          <Boton onClick={onEditar}>{t.detalle.editarDatos}</Boton>
          <Boton variante="peligro" disabled={eliminando} onClick={() => void eliminar()}>
            <Trash2 size={18} aria-hidden="true" />
            {t.detalle.eliminarDocumento}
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
  const { t } = useTextos();
  const th = "border-b border-border px-4 py-2.5 text-[13px] font-medium whitespace-nowrap text-ink2";
  const td = "border-b border-border px-4 py-3 text-sm whitespace-nowrap num";
  return (
    <>
      <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
        <table className="w-full min-w-[640px] border-collapse [&_tbody_tr:last-child_td]:border-b-0">
          <thead>
            <tr>
              <th scope="col" className={`${th} text-left`}>
                {t.campos.codigo}
              </th>
              <th scope="col" className={`${th} w-full text-left`}>
                {t.campos.descripcion}
              </th>
              <th scope="col" className={`${th} text-right`}>
                {t.campos.cantidadCorta}
              </th>
              <th scope="col" className={`${th} text-right`}>
                {t.campos.precio}
              </th>
              <th scope="col" className={`${th} text-right`}>
                {t.campos.subtotal}
              </th>
              <th scope="col" className={`${th} text-right`}>
                {t.campos.descuentoCorto}
              </th>
              <th scope="col" className={`${th} text-right`}>
                {t.campos.netoLineaCorto}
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
                {it.descuento ? ` ${t.detalle.descuentoCon(pesos(it.descuento))}` : ""}
                {it.codigo && (
                  <>
                    {" "}
                    · {t.campos.codigoMinuscula} <span className="font-mono text-xs">{it.codigo}</span>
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

/** Suma del flete de las líneas; `null` si ninguna lo trae. */
function fleteTotal(d: DocumentoExtraido): number | null {
  const con = d.items.filter((it) => (it.flete ?? 0) > 0);
  return con.length === 0 ? null : con.reduce((acc, it) => acc + (it.flete ?? 0), 0);
}

/** Base del impuesto específico: solo se puede derivar con un único impuesto adicional y líneas que lo lleven. */
function baseEspecifico(d: DocumentoExtraido): number | null {
  if (d.impuestosAdicionales.length !== 1) return null;
  const con = d.items.filter((it) => (it.impuestoEspecifico ?? 0) > 0);
  if (con.length === 0) return null;
  return con.reduce((acc, it) => acc + (it.netoLinea ?? it.subtotal ?? 0), 0);
}

function textoCuadra(d: DocumentoExtraido, t: Textos): string {
  if (d.impuestosAdicionales.length === 0) return t.detalle.cuadra;
  return llenar(t.detalle.cuadraConEspecifico, { nombres: d.impuestosAdicionales.map((i) => i.nombre).join(", ") });
}

function MontosLectura({ documento: d }: { documento: DocumentoExtraido }) {
  const { t } = useTextos();
  const flete = fleteTotal(d);
  const base = baseEspecifico(d);
  const filas: Array<{ etiqueta: string; valor: number | null; nota?: string }> = [
    { etiqueta: t.campos.neto, valor: d.neto },
    ...(flete !== null ? [{ etiqueta: t.detalle.flete, valor: flete, nota: t.detalle.fleteBase }] : []),
    { etiqueta: t.campos.iva, valor: d.iva },
    ...(d.exento ? [{ etiqueta: t.campos.exento, valor: d.exento }] : []),
    ...(d.depositoEnvases ? [{ etiqueta: t.campos.envases, valor: d.depositoEnvases }] : []),
    ...d.impuestosAdicionales.map((imp) => ({
      etiqueta: imp.nombre,
      valor: imp.monto,
      nota: base !== null ? llenar(t.detalle.base, { monto: pesos(base) }) : undefined,
    })),
  ];
  return (
    <>
      <div className="hidden flex-wrap items-center justify-between gap-6 rounded-xl border border-border p-5 md:flex">
        <div className="flex flex-wrap gap-8">
          {filas.map((f) => (
            <div key={f.etiqueta} className="flex flex-col gap-1">
              <span className="text-[13px] text-ink2">{f.etiqueta}</span>
              <span className="num text-xl leading-tight font-medium">{pesos(f.valor)}</span>
              {f.nota && <span className="num text-xs text-ink2">{f.nota}</span>}
            </div>
          ))}
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="text-[13px] text-ink2">{t.campos.total}</span>
          <span className="num text-5xl leading-none font-medium tracking-[-0.02em]">{pesos(d.total)}</span>
        </div>
      </div>
      <dl className="flex flex-col rounded-xl border border-border md:hidden">
        {filas.map((f) => (
          <div key={f.etiqueta} className="flex justify-between gap-3 border-b border-border px-4 py-3">
            <dt className="flex flex-col text-sm text-ink2">
              {f.etiqueta}
              {f.nota && <span className="num text-xs">{f.nota}</span>}
            </dt>
            <dd className="num text-base font-medium">{pesos(f.valor)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-3 px-4 py-3">
          <dt className="text-sm font-medium">{t.campos.total}</dt>
          <dd className="num text-xl font-medium">{pesos(d.total)}</dd>
        </div>
      </dl>
    </>
  );
}

function RecepcionYPago({ registro, onRecargar, onVista }: { registro: RegistroDocumento; onRecargar: () => void; onVista: (v: Vista) => void }) {
  const { t } = useTextos();
  const { marcarPagada, deshacer, guardando, falloGuardar } = usePagos();
  const estado = estadoRecepcion(registro);
  const { recepcion, pago } = registro;
  const pagada = !!pago?.pagadoEn;
  const hoy = fechaLocal(new Date());
  const diferencias = recepcion?.diferencias ?? [];
  const aprox = diferencias.reduce((acc, x) => acc + (x.montoAproximado ?? 0), 0);

  const cambiar = async (accion: (id: string) => Promise<boolean>) => {
    if (await accion(registro.id)) onRecargar();
  };

  let textoVence: string | null = null;
  if (pago && !pagada) {
    const n = diasHasta(pago.vencimiento, hoy);
    const dias = n === 0 ? t.vencimiento.venceHoy : n === 1 ? t.vencimiento.venceManana : n > 0 ? t.vencimiento.venceEn(n) : t.vencimiento.vencioHace(-n);
    textoVence = `${llenar(t.detalle.vencimiento, { fecha: fecha(pago.vencimiento, t.comun.sinFecha) })} · ${dias}`;
  }

  const tarjeta = "flex flex-col gap-3 rounded-xl border border-border p-4";
  return (
    <div className="grid gap-3 md:grid-cols-2 md:gap-4">
      <section className={tarjeta} aria-labelledby="det-recepcion">
        <div className="flex items-center justify-between gap-2">
          <h3 id="det-recepcion" className="text-[15px] font-medium">
            {t.detalle.recepcion}
          </h3>
          <span className="text-xs font-medium text-ink2">
            {estado === "recibida" ? t.recepcion.marcaRecibida : estado === "con-faltantes" ? t.recepcion.marcaConFaltantes : t.recepcion.marcaPorRecibir}
          </span>
        </div>
        {estado === "por-recibir" && <p className="text-sm text-ink2">{t.detalle.porRecibirTexto}</p>}
        {estado === "recibida" && <p className="text-sm text-ink2">{t.detalle.sinDiferencias}</p>}
        {estado === "con-faltantes" && (
          <div className="flex flex-col gap-2 rounded-lg bg-attn-soft px-3 py-2 text-[13px] leading-normal text-attn">
            <span className="flex items-center gap-1.5 font-medium">
              <PackageX size={16} aria-hidden="true" />
              {t.detalle.diferenciasTitulo}
            </span>
            <ul className="list-none">
              {diferencias.map((x) => (
                <li key={`${x.indice}-${x.motivo}`}>
                  {x.motivo === "falta" ? t.recepcion.falta : t.recepcion.danado}: {x.descripcion}
                  {x.montoAproximado !== null && <span className="num"> · {llenar(t.detalle.aproximado, { monto: pesos(x.montoAproximado) })}</span>}
                </li>
              ))}
            </ul>
            {aprox > 0 && <span className="num">{llenar(t.detalle.totalAproximado, { monto: pesos(aprox) })}</span>}
            <strong className="font-semibold">{t.pagos.notaCredito}</strong>
          </div>
        )}
        <Boton onClick={() => onVista("contar")} className="self-start">
          {t.detalle.contar}
        </Boton>
      </section>

      <section className={tarjeta} aria-labelledby="det-pago">
        <div className="flex items-center justify-between gap-2">
          <h3 id="det-pago" className="text-[15px] font-medium">
            {t.detalle.pago}
          </h3>
          {pago && <span className="text-xs font-medium text-ink2">{pagada ? t.detalle.estadoPagada : t.detalle.estadoPorPagar}</span>}
        </div>
        {!pago && <p className="text-sm text-ink2">{t.detalle.sinPlazo}</p>}
        {pago && (
          <p className="text-sm text-ink2">
            {pagada ? llenar(t.detalle.pagadaEl, { fecha: fecha(fechaLocal(new Date(pago.pagadoEn as string)), t.comun.sinFecha) }) : textoVence}
            {pago.plazoDias !== null && pago.plazoDias !== undefined && (
              <>
                <br />
                {pago.plazoDias === 0 ? t.pago.contado : llenar(t.pago.desdeEmision, { n: pago.plazoDias })}
              </>
            )}
          </p>
        )}
        {falloGuardar && <Aviso tipo="error">{t.comun.errorGuardar}</Aviso>}
        <div className="flex flex-wrap gap-2">
          <Boton onClick={() => onVista("plazo")} disabled={guardando}>
            {pago ? t.detalle.cambiarPlazo : t.detalle.elegirPlazo}
          </Boton>
          {pago && !pagada && (
            <Boton disabled={guardando} onClick={() => void cambiar(marcarPagada)}>
              <Check size={18} aria-hidden="true" />
              {guardando ? t.detalle.guardando : t.pagos.marcarPagada}
            </Boton>
          )}
          {pago && pagada && (
            <Boton variante="fantasma" disabled={guardando} onClick={() => void cambiar(deshacer)}>
              <Undo2 size={18} aria-hidden="true" />
              {t.pagos.deshacer}
            </Boton>
          )}
        </div>
      </section>
    </div>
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
  const { t } = useTextos();
  const [documento, setDocumento] = useState(registro.documento);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const validacion = useMemo(() => validarDocumento(documento), [documento]);
  const urlImagen = useUrlObjeto(registro.imagen);
  const editado = documento !== registro.documento;

  const cancelar = () => {
    if (!editado || window.confirm(t.detalle.descartarPregunta)) onCancelar();
  };

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      onGuardado(await obtenerRepositorio().actualizar(registro.id, { documento, validacion, editadoPorUsuario: true }));
    } catch (e) {
      setError(`${e instanceof Error ? e.message : String(e)} ${t.detalle.siguenAqui}`);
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
              aria-label={t.detalle.volverDetalle}
              onClick={cancelar}
              className="-ml-3 flex size-11 items-center justify-center rounded-lg md:ml-0 md:size-10 md:border md:border-border-strong"
            >
              <ChevronLeft size={24} aria-hidden="true" className="md:size-5" />
            </button>
            <h1 className="text-2xl leading-tight font-medium tracking-[-0.01em] md:font-display md:text-[40px] md:leading-[1.05] md:tracking-[-0.02em]">
              {t.detalle.editarDocumento}
            </h1>
            <span className="ml-2 hidden md:inline-flex">
              <Estado estado={estadoValidacion(validacion)} />
            </span>
          </div>
          <div className="hidden items-center gap-2 md:flex">
            <Boton variante="fantasma" onClick={cancelar}>
              {t.comun.cancelar}
            </Boton>
            <Boton variante="primario" className="px-6" disabled={guardando} onClick={() => void guardar()}>
              {guardando ? t.detalle.guardando : t.detalle.guardarCambios}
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

        <div className="bg-canvas fixed inset-x-0 bottom-0 z-20 flex flex-col gap-1 px-4 pt-3 pb-4 shadow-vidrio md:hidden">
          <Boton variante="primario" tamano="grande" disabled={guardando} onClick={() => void guardar()}>
            {guardando ? t.detalle.guardando : t.detalle.guardarCambios}
          </Boton>
          <Boton variante="fantasma" onClick={cancelar}>
            {t.comun.cancelar}
          </Boton>
        </div>
      </div>
    </Marco>
  );
}
