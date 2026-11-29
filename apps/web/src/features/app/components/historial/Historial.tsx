"use client";

import type { RegistroDocumento } from "@facturin/core";
import { Check, Download, FileSpreadsheet, Package, Search, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { obtenerRepositorio } from "../../../../lib/controlador";
import type { Textos } from "../../idiomas";
import { useConteo } from "../../hooks/useConteo";
import { useExportarExcel } from "../../hooks/useExportarExcel";
import { useIrAEscanear } from "../../hooks/useIrAEscanear";
import { useTextos } from "../../hooks/useTextos";
import { descargarCsv } from "../../lib/csv";
import { estadoValidacion, fecha, pesos } from "../../lib/formato";
import { filtrarRegistros, mesesConDocumentos, opcionesOrigen, type FiltroOrigen } from "../../lib/filtros";
import { estadoRecepcion } from "../../lib/recepcion";
import { textoTipo } from "../../lib/textos";
import { rutaDetalle, RUTA_ESCANEAR } from "../../rutas";
import { Contenido, Marco, Titulo } from "../Marco";
import { Aviso, Boton, clasesBoton, Contadores, Estado, Origen } from "../ui";

export function Historial() {
  const irAEscanear = useIrAEscanear();
  const { conteo } = useConteo();
  const { t } = useTextos();
  const excel = useExportarExcel();
  const [registros, setRegistros] = useState<RegistroDocumento[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [mes, setMes] = useState("");
  const [origen, setOrigen] = useState<FiltroOrigen>("todos");

  useEffect(() => {
    obtenerRepositorio()
      .listar()
      .then(setRegistros, (e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const visibles = useMemo(() => filtrarRegistros(registros ?? [], { texto, mes, origen }), [registros, texto, mes, origen]);
  const meses = useMemo(() => mesesConDocumentos(registros ?? [], t.historial.meses), [registros, t.historial.meses]);
  const total = registros?.length ?? 0;
  const filtrando = texto !== "" || mes !== "" || origen !== "todos";

  return (
    <Marco seccion="historial">
      <Contenido className="gap-4 md:gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
            <Titulo>{t.navegacion.historial}</Titulo>
            {registros && <p className="hidden text-sm text-ink2 md:block">{t.historial.guardadosEnEquipo(total)}</p>}
          </div>
          <div className="flex gap-2 max-md:hidden">
            <BotonesExportar
              textos={t}
              deshabilitado={visibles.length === 0}
              generando={excel.generando}
              onExcel={() => void excel.exportar(visibles)}
              onCsv={() => descargarCsv(visibles)}
            />
          </div>
        </div>

        <div className="rounded-xl border border-border p-4 md:border-0 md:p-0">
          <div className="md:hidden">
            <Contadores conteo={conteo} conManual />
          </div>
          <div className="hidden gap-4 md:grid md:grid-cols-3">
            {(["dispositivo", "nube", "manual"] as const).map((clave) => (
              <div key={clave} className="flex flex-col gap-1 rounded-xl border border-border px-5 py-4">
                <span className="num text-[32px] leading-[1.05] font-medium tracking-[-0.02em]">{conteo ? conteo[clave] : "–"}</span>
                {clave === "manual" ? <span className="text-[13px] text-ink2">{t.origen.aMano}</span> : <Origen origen={clave} />}
              </div>
            ))}
          </div>
        </div>

        {error && <Aviso tipo="error">{error}</Aviso>}
        {excel.fallo && <Aviso tipo="error">{t.excel.error}</Aviso>}

        <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
          <div className="relative md:flex-[1_1_280px]">
            <label htmlFor="buscar" className="sr-only">
              {t.historial.buscar}
            </label>
            <Search size={20} aria-hidden="true" className="pointer-events-none absolute top-3.5 left-3 text-ink2 md:top-2.5" />
            <input
              id="buscar"
              type="search"
              placeholder={t.historial.buscar}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              className="h-12 w-full rounded-md border border-border-control bg-canvas pr-3 pl-10 text-base md:h-10 md:text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="mes" className="sr-only">
              {t.historial.mesDelDocumento}
            </label>
            <select
              id="mes"
              value={mes}
              onChange={(e) => setMes(e.target.value)}
              className="h-12 min-w-0 flex-1 rounded-md border border-border-control bg-canvas px-3 text-base md:h-10 md:flex-none md:text-sm"
            >
              <option value="">{t.historial.todosLosMeses}</option>
              {meses.map((m) => (
                <option key={m.valor} value={m.valor}>
                  {m.texto}
                </option>
              ))}
            </select>
            {mes && (
              <button
                type="button"
                aria-label={t.historial.quitarMes}
                onClick={() => setMes("")}
                className="flex size-11 items-center justify-center rounded-lg text-ink2 hover:bg-paper md:size-10"
              >
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </div>
          <div
            role="group"
            aria-label={t.origen.grupo}
            className="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:gap-0 md:rounded-lg md:border md:border-border-control md:p-0.5 md:px-0.5"
          >
            {opcionesOrigen(t).map((f) => {
              const activo = origen === f.valor;
              return (
                <button
                  key={f.valor}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => setOrigen(f.valor)}
                  className={`h-11 shrink-0 rounded-full border px-4 text-[15px] font-medium whitespace-nowrap md:h-[34px] md:rounded-md md:border-0 md:px-3 md:text-[13px] ${
                    activo ? "border-accent bg-accent-soft text-accent-strong" : "border-border-strong bg-canvas text-ink"
                  }`}
                >
                  {f.texto}
                </button>
              );
            })}
          </div>
        </div>

        {registros === null && !error ? (
          <p className="py-8 text-center text-sm text-ink2" aria-live="polite">
            {t.historial.cargando}
          </p>
        ) : total === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border-strong px-6 py-12 text-center">
            <p className="text-base font-medium">{t.historial.vacioTitulo}</p>
            <p className="max-w-[420px] text-sm text-ink2">{t.historial.vacioTexto}</p>
            <Link href={RUTA_ESCANEAR} onClick={irAEscanear} className={clasesBoton("primario")}>
              {t.historial.escanearUno}
            </Link>
          </div>
        ) : visibles.length === 0 ? (
          <p className="rounded-xl border border-border px-4 py-8 text-center text-sm text-ink2">
            {filtrando ? t.historial.sinCoincidirFiltros : t.historial.sinCoincidirBusqueda}
          </p>
        ) : (
          <>
            <TablaHistorial registros={visibles} textos={t} />
            <ListaHistorial registros={visibles} textos={t} />
          </>
        )}

        <div className="flex flex-col gap-3 md:hidden">
          <BotonesExportar
            textos={t}
            deshabilitado={visibles.length === 0}
            generando={excel.generando}
            onExcel={() => void excel.exportar(visibles)}
            onCsv={() => descargarCsv(visibles)}
          />
        </div>
      </Contenido>
    </Marco>
  );
}

/** Excel es la acción principal; CSV queda como secundaria. Mientras genera el Excel, su botón se deshabilita. */
function BotonesExportar({
  textos,
  deshabilitado,
  generando,
  onExcel,
  onCsv,
}: {
  textos: Textos;
  deshabilitado: boolean;
  generando: boolean;
  onExcel: () => void;
  onCsv: () => void;
}) {
  return (
    <>
      <Boton variante="primario" disabled={deshabilitado || generando} onClick={onExcel} className="max-md:w-full">
        <FileSpreadsheet size={20} aria-hidden="true" />
        {generando ? textos.excel.generando : textos.excel.exportar}
      </Boton>
      <Boton disabled={deshabilitado} onClick={onCsv} className="max-md:w-full">
        <Download size={20} aria-hidden="true" />
        {textos.excel.csv}
      </Boton>
    </>
  );
}

/** Marca de recepción de una factura. Las boletas no pasan por recepción y no llevan marca. */
function MarcaRecepcion({ registro, textos }: { registro: RegistroDocumento; textos: Textos }) {
  const estado = estadoRecepcion(registro);
  if (estado === null) return null;
  if (estado === "recibida") {
    return (
      <span className="inline-flex h-6 items-center gap-1 text-xs font-medium text-ink2">
        <Check size={14} strokeWidth={2.5} aria-hidden="true" />
        {textos.recepcion.marcaRecibida}
      </span>
    );
  }
  if (estado === "con-faltantes") {
    return (
      <span className="inline-flex h-6 items-center gap-1 rounded-full bg-attn-soft pr-2 pl-1.5 text-xs font-medium text-attn">
        <TriangleAlert size={14} aria-hidden="true" />
        {textos.recepcion.marcaConFaltantes}
      </span>
    );
  }
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-full bg-accent-soft pr-2 pl-1.5 text-xs font-medium text-accent-strong">
      <Package size={14} aria-hidden="true" />
      {textos.recepcion.marcaPorRecibir}
    </span>
  );
}

function TablaHistorial({ registros, textos }: { registros: RegistroDocumento[]; textos: Textos }) {
  const th = "border-b border-border bg-canvas px-4 py-2.5 text-left text-[13px] font-medium whitespace-nowrap text-ink2";
  const td = "border-b border-border px-4 py-3 text-sm whitespace-nowrap";
  return (
    <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
      <table className="w-full min-w-[760px] border-collapse [&_tbody_tr:last-child_td]:border-b-0">
        <thead>
          <tr>
            <th scope="col" className={th}>
              {textos.historial.fecha}
            </th>
            <th scope="col" className={`${th} w-full`}>
              {textos.historial.proveedor}
            </th>
            <th scope="col" className={th}>
              {textos.historial.documento}
            </th>
            <th scope="col" className={th}>
              {textos.origen.grupo}
            </th>
            <th scope="col" className={th}>
              {textos.historial.estado}
            </th>
            <th scope="col" className={`${th} text-right`}>
              {textos.historial.total}
            </th>
          </tr>
        </thead>
        <tbody>
          {registros.map((r) => (
            <tr key={r.id} className="relative hover:bg-paper">
              <td className={`${td} num`}>{fecha(r.documento.fecha, textos.comun.sinFecha)}</td>
              <td className={`${td} font-medium !whitespace-normal`}>
                <Link href={rutaDetalle(r.id)} className="after:absolute after:inset-0">
                  {r.documento.emisor ?? textos.comun.sinProveedor}
                </Link>
              </td>
              <td className={td}>
                {textoTipo(r.documento.tipoDocumento, textos)}
                {r.documento.folio && (
                  <span className="ml-1 font-mono text-xs">
                    {textos.guardado.folio} {r.documento.folio}
                  </span>
                )}
              </td>
              <td className={td}>
                <Origen origen={r.procedencia} />
              </td>
              <td className={td}>
                <span className="flex items-center gap-2">
                  <Estado estado={estadoValidacion(r.validacion)} />
                  <MarcaRecepcion registro={r} textos={textos} />
                </span>
              </td>
              <td className={`${td} num text-right font-medium`}>{pesos(r.documento.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ListaHistorial({ registros, textos }: { registros: RegistroDocumento[]; textos: Textos }) {
  return (
    <ul className="flex flex-col overflow-hidden rounded-xl border border-border md:hidden">
      {registros.map((r) => (
        <li key={r.id} className="border-b border-border last:border-b-0">
          <Link href={rutaDetalle(r.id)} className="flex justify-between gap-3 px-4 py-3 hover:bg-paper">
            <span className="flex min-w-0 flex-col gap-1">
              <span className="text-[15px] leading-snug font-medium">{r.documento.emisor ?? textos.comun.sinProveedor}</span>
              <span className="text-[13px] leading-snug text-ink2">
                {textoTipo(r.documento.tipoDocumento, textos)}
                {r.documento.folio && (
                  <span className="ml-1 font-mono text-xs">
                    {textos.guardado.folio} {r.documento.folio}
                  </span>
                )}{" "}
                · {fecha(r.documento.fecha, textos.comun.sinFecha)}
              </span>
              <span className="flex flex-wrap items-center gap-3">
                <Origen origen={r.procedencia} chico />
                <Estado estado={estadoValidacion(r.validacion)} />
                <MarcaRecepcion registro={r} textos={textos} />
              </span>
            </span>
            <span className="num text-base font-medium whitespace-nowrap">{pesos(r.documento.total)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
