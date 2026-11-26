"use client";

import type { MotivoDiferencia } from "@facturin/core";
import { Check, ChevronLeft, LoaderCircle, MessageSquareText, Minus, PencilLine, Plus } from "lucide-react";
import { useState } from "react";
import type { useRecepcion } from "../../hooks/useRecepcion";
import { useTextos } from "../../hooks/useTextos";
import { parsearCantidad } from "../../lib/cantidad";
import { numero, pesos } from "../../lib/formato";
import type { LineaRecepcion } from "../../logica/recepcion";
import { Contenido, Titulo } from "../Marco";
import { clasesBoton } from "../ui";
import { EstadoLecturaDocumento, Fallo, llenar } from "./Piezas";

type Recepcion = ReturnType<typeof useRecepcion>;

const CLASES_OPCION =
  "flex h-10 flex-1 items-center justify-center rounded-lg border border-border-strong bg-canvas px-2 text-sm font-medium text-ink transition-colors hover:bg-paper aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-white aria-pressed:hover:bg-accent";
const CLASES_PASO =
  "flex size-11 shrink-0 items-center justify-center rounded-lg border border-border-strong bg-canvas text-ink hover:bg-paper disabled:cursor-not-allowed disabled:opacity-40";

/** Cantidad que llegó bien: botones − / + y número escrito. Solo avisa con valores válidos. */
function Cantidad({ l, r, id }: { l: LineaRecepcion; r: Recepcion; id: string }) {
  const { t } = useTextos();
  const [texto, setTexto] = useState<string | null>(null);
  const maximo = l.cantidad ?? 0;
  const motivo: MotivoDiferencia = l.motivo ?? "falta";

  const poner = (valor: number) => {
    setTexto(null);
    r.marcar(l.indice, Math.min(Math.max(valor, 0), maximo), motivo);
  };
  const escribir = (valorEscrito: string) => {
    setTexto(valorEscrito);
    // Vacío o texto sin número: se espera a que termine de escribir y no se toca el conteo.
    const valor = parsearCantidad(valorEscrito, l.cantidad);
    if (valor === null) return;
    // Un valor fuera de rango (negativo, decimal, mayor a lo facturado) se corrige en pantalla.
    if (String(valor) !== valorEscrito.trim()) setTexto(String(valor));
    r.marcar(l.indice, valor, motivo);
  };

  return (
    <div className="flex items-center gap-1.5">
      <button type="button" aria-label={t.recepcion.unoMenos} className={CLASES_PASO} disabled={l.recibido <= 0} onClick={() => poner(l.recibido - 1)}>
        <Minus size={20} aria-hidden="true" />
      </button>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={texto ?? String(l.recibido)}
        onChange={(e) => escribir(e.target.value)}
        onBlur={() => setTexto(null)}
        className="num h-11 w-16 rounded-md border border-border-control bg-canvas px-2 text-center text-[17px] font-medium text-ink md:text-base"
      />
      <button type="button" aria-label={t.recepcion.unoMas} className={CLASES_PASO} disabled={l.recibido >= maximo} onClick={() => poner(l.recibido + 1)}>
        <Plus size={20} aria-hidden="true" />
      </button>
    </div>
  );
}

function LineaFalta({ l, r }: { l: LineaRecepcion; r: Recepcion }) {
  const { t } = useTextos();
  const idCantidad = `recibido-${l.indice}`;
  const motivo: MotivoDiferencia = l.motivo ?? "falta";
  const monto =
    l.montoAproximado === null ? (
      <span className="text-ink2">{t.recepcion.sinMontoLinea}</span>
    ) : (
      <span className="text-attn">{llenar(t.recepcion.aproxLinea, { monto: pesos(l.montoAproximado) })}</span>
    );

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border bg-canvas p-4 md:grid md:grid-cols-[minmax(0,1fr)_auto_280px_170px] md:items-center md:gap-5 md:rounded-none md:border-0 md:border-b md:px-4 md:py-3.5 md:last:border-b-0">
      <div className="flex items-baseline justify-between gap-3 md:flex-col md:items-start md:justify-start md:gap-0.5">
        <h3 className="min-w-0 text-base leading-snug font-medium md:text-[15px]">{l.descripcion}</h3>
        <span className="num shrink-0 text-[13px] text-ink2">
          {l.sinCantidad ? (
            <span className="hidden md:inline">{t.recepcion.sinCantidadCorta}</span>
          ) : (
            llenar(t.recepcion.facturado, { n: numero(l.cantidad) })
          )}
        </span>
      </div>

      {l.sinCantidad ? (
        <>
          <p className="text-[13px] text-ink2 md:hidden">{t.recepcion.sinCantidadFactura}</p>
          <div className="hidden md:block" />
          <div role="group" aria-label={t.recepcion.pregunta} className="flex gap-2 md:w-[280px]">
            <button type="button" aria-pressed={l.completa} className={CLASES_OPCION} onClick={() => r.marcar(l.indice, 1, motivo)}>
              {t.recepcion.llego}
            </button>
            <button type="button" aria-pressed={!l.completa} className={CLASES_OPCION} onClick={() => r.marcar(l.indice, 0, motivo)}>
              {t.recepcion.noLlego}
            </button>
          </div>
          <div className="text-[13px] leading-snug md:text-right">
            {l.completa ? <span className="hidden text-ink2 md:inline">{t.recepcion.nada}</span> : <span className="text-ink2">{t.recepcion.sinMontoLinea}</span>}
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 md:justify-start">
            <label htmlFor={idCantidad} className="text-sm text-ink2 md:sr-only">
              {t.recepcion.recibido}
            </label>
            <Cantidad l={l} r={r} id={idCantidad} />
          </div>
          <div className="md:w-[280px]">
            {l.completa ? (
              <span className="hidden h-10 items-center gap-1.5 text-sm font-medium text-ok md:inline-flex">
                <Check size={18} strokeWidth={2.5} aria-hidden="true" />
                {t.recepcion.llegoCompleto}
              </span>
            ) : (
              <div role="group" aria-label={t.recepcion.motivo} className="flex gap-2">
                <button type="button" aria-pressed={motivo === "falta"} className={CLASES_OPCION} onClick={() => r.marcar(l.indice, l.recibido, "falta")}>
                  {t.recepcion.falta}
                </button>
                <button type="button" aria-pressed={motivo === "danado"} className={CLASES_OPCION} onClick={() => r.marcar(l.indice, l.recibido, "danado")}>
                  {t.recepcion.danado}
                </button>
              </div>
            )}
          </div>
          <div className="num text-[13px] leading-snug md:text-right">
            {l.completa ? <span className="hidden text-ink2 md:inline">{t.recepcion.nada}</span> : monto}
          </div>
        </>
      )}
    </li>
  );
}

/**
 * Cuánto llegó bien de cada producto. Lo marcado vive en `r` y no se guarda hasta "Guardar conteo".
 * Con diferencias, "Armar mensaje" abre el mensaje sin guardar (`onMensaje`); "Guardar conteo" guarda y, si
 * salió bien, lleva al mensaje; sin diferencias, guardar sigue al paso siguiente (`onGuardado`).
 */
export function FaltaAlgo({
  r,
  paso,
  onVolver,
  onMensaje,
  onGuardado,
}: {
  r: Recepcion;
  paso?: { actual: number; total: number };
  onVolver: () => void;
  onMensaje: () => void;
  onGuardado: () => void;
}) {
  const { t } = useTextos();
  const documento = r.registro?.documento;
  const listo = !r.cargando && !r.noEncontrado && !r.falloCargar && r.registro !== null;
  const lineas = r.lineas.filter((l) => l.contable);
  const conDiferencias = r.mensaje !== "";
  const total = documento?.total ?? null;

  /** Guarda y, solo si salió bien, avanza; con error lo marcado sigue en pantalla. */
  const guardar = async (conMensaje: boolean) => {
    if (await r.guardar()) (conMensaje && conDiferencias ? onMensaje : onGuardado)();
  };

  const botonGuardar = (clases: string) => (
    <button type="button" disabled={r.guardando} onClick={() => guardar(true)} className={clases}>
      {r.guardando && <LoaderCircle size={20} aria-hidden="true" className="animate-spin" />}
      {r.guardando ? t.recepcion.guardando : t.recepcion.guardar}
    </button>
  );
  const botonSinMensaje = (clases: string) =>
    conDiferencias ? (
      <button type="button" disabled={r.guardando} onClick={() => guardar(false)} className={clases}>
        {t.recepcion.seguirSinMensaje}
      </button>
    ) : null;

  const botonMensaje = (clases: string) =>
    conDiferencias ? (
      <button type="button" disabled={r.guardando} onClick={onMensaje} className={clases}>
        <MessageSquareText size={20} aria-hidden="true" />
        {t.recepcion.armarMensaje}
      </button>
    ) : null;

  const clasesFantasma = clasesBoton("fantasma", "normal");
  const clasesSecundario = clasesBoton("secundario", "normal");

  return (
    <Contenido className={`gap-4 md:gap-6 md:pb-12 ${conDiferencias ? "pb-60" : "pb-44"}`}>
      <button type="button" onClick={onVolver} className="-ml-3 flex h-11 w-fit items-center gap-1 rounded-lg px-2 text-sm font-medium text-ink2 hover:text-ink md:ml-0 md:px-0">
        <ChevronLeft size={22} aria-hidden="true" />
        {t.recepcion.titulo}
      </button>

      <div className="flex flex-col gap-2">
        {paso && <span className="num text-[13px] text-ink2 md:hidden">{llenar(t.resultado.paso, { actual: paso.actual, total: paso.total })}</span>}
        {documento && (
          <span className="hidden text-[13px] text-ink2 md:block">
            {documento.emisor ?? t.resultado.sinProveedor}
            {documento.folio && (
              <>
                {" · "}
                {t.resultado.factura} <span className="font-mono">{t.comun.numero} {documento.folio}</span>
              </>
            )}
          </span>
        )}
        <Titulo>{t.recepcion.faltaTitulo}</Titulo>
        <p className="text-[15px] leading-normal text-ink2">{t.recepcion.faltaSubtitulo}</p>
      </div>

      <div className="flex flex-col gap-4 md:grid md:grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] md:items-start md:gap-4">
        <div role="note" className="flex gap-3 rounded-xl bg-attn-soft p-4 text-attn">
          <PencilLine size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
          <div className="flex flex-col gap-1">
            <strong className="text-[15px] leading-snug font-semibold">{t.recepcion.anotaAntesDeFirmar}</strong>
            <span className="text-sm leading-normal">{t.recepcion.anotaAntesDeFirmarTexto}</span>
          </div>
        </div>
        {r.falloGuardar && <Fallo texto={t.comun.errorGuardar} onReintentar={() => guardar(true)} />}
      </div>

      {!listo && (
        <EstadoLecturaDocumento
          cargando={r.cargando}
          falloCargar={r.falloCargar}
          noEncontrado={r.noEncontrado}
          recargar={r.recargar}
          textoCargando={t.recepcion.cargandoProductos}
          altoBloque={60}
          bloques={3}
        />
      )}

      {listo && (
        <>
          <ul className="flex flex-col gap-3 md:gap-0 md:overflow-hidden md:rounded-xl md:border md:border-border">
            <li
              aria-hidden="true"
              className="hidden grid-cols-[minmax(0,1fr)_auto_280px_170px] gap-5 border-b border-border bg-paper px-4 py-2.5 text-[13px] font-medium text-ink2 md:grid"
            >
              <span>{t.recepcion.producto}</span>
              <span className="min-w-[168px]">{t.recepcion.recibido}</span>
              <span>{t.recepcion.motivo}</span>
              <span className="text-right">{t.recepcion.faltaAproximado}</span>
            </li>
            {lineas.map((l) => (
              <LineaFalta key={l.indice} l={l} r={r} />
            ))}
          </ul>

          <div className="flex flex-col gap-1 rounded-xl border border-border bg-paper p-4">
            <span className="text-[13px] font-medium text-ink2">{t.recepcion.faltaAproximado}</span>
            {r.totalAproximado > 0 ? (
              <span className="num text-[32px] leading-[1.1] font-medium tracking-[-0.02em]">{pesos(r.totalAproximado)}</span>
            ) : (
              <span className="text-base font-medium">{t.recepcion.sinMontoTotal}</span>
            )}
            <span className="text-[13px] leading-normal text-ink2">
              {llenar(t.recepcion.notaAproximado, { total: total === null ? "" : ` (${pesos(total)})` })}
            </span>
          </div>

          <div className="hidden flex-wrap gap-3 md:flex">
            {botonGuardar(`${clasesBoton("primario", "grande")} bg-accent px-6 hover:bg-accent-strong`)}
            {botonMensaje(clasesSecundario)}
            {botonSinMensaje(clasesFantasma)}
          </div>

          <div className="bg-canvas fixed inset-x-0 bottom-0 z-10 flex flex-col gap-1 px-4 pt-3 pb-4 shadow-vidrio md:hidden">
            {botonGuardar(`${clasesBoton("primario", "grande")} bg-accent hover:bg-accent-strong`)}
            {botonMensaje(clasesSecundario)}
            {botonSinMensaje(clasesFantasma)}
          </div>
        </>
      )}
    </Contenido>
  );
}
