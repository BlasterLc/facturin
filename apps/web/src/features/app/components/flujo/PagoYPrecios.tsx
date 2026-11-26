"use client";

import { Calendar, Check, LoaderCircle, ReceiptText } from "lucide-react";
import { useEffect, useState } from "react";
import { usePago } from "../../hooks/usePago";
import { useTextos } from "../../hooks/useTextos";
import { fecha, pesos } from "../../lib/formato";
import { opcionSugerida, type OpcionPago } from "../../logica/pago";
import { Contenido, Titulo } from "../Marco";
import { clasesBoton } from "../ui";
import { EstadoLecturaDocumento, Fallo, Vacio, llenar } from "./Piezas";

const OPCIONES: OpcionPago[] = [0, 30, 60, "otro"];

/**
 * Pago: plazo y vencimiento de la factura. Nada se guarda sin que la persona confirme;
 * "Saltar por ahora" deja la factura sin plazo.
 */
export function PagoYPrecios({
  id,
  paso,
  onTerminar,
  modo = "flujo",
}: {
  id: string;
  paso?: { actual: number; total: number };
  onTerminar: () => void;
  modo?: "flujo" | "detalle";
}) {
  const { t } = useTextos();
  const p = usePago(id);
  const [descartada, setDescartada] = useState(false);

  const documento = p.registro?.documento;
  const listo =
    !p.cargando && !p.noEncontrado && !p.falloCargar && p.registro !== null;
  const resuelto = p.resuelto;
  const sugerencia = p.sugerencia;
  const sinEmision = !documento?.fecha;

  const etiqueta = (o: OpcionPago) =>
    o === 0
      ? t.pago.contado
      : o === 30
        ? t.pago.dias30
        : o === 60
          ? t.pago.dias60
          : t.pago.otro;

  const confirmar = async () => {
    if (await p.confirmar()) onTerminar();
  };

  const sugerida = sugerencia ? opcionSugerida(sugerencia) : null;
  // Sin fecha de emisión no se pueden contar días: solo se elige el vencimiento ("otro"), nunca un plazo fijo.
  const mostrarSugerencia =
    !!sugerencia &&
    sugerencia.origen !== "ninguno" &&
    sugerida !== null &&
    !descartada &&
    (!sinEmision || sugerida === "otro");
  const usar = () => {
    if (sugerida === null || !sugerencia) return;
    // Los setters parten del mismo formulario: dos llamadas seguidas se pisan, así que va una sola.
    if (sugerida !== "otro") p.elegir(sugerida);
    else p.elegir("otro", sugerencia.vencimiento ?? undefined);
    setDescartada(true);
  };

  const forzarOtro = listo && !!p.aplica && sinEmision && p.opcion !== "otro";
  const { elegir } = p;
  useEffect(() => {
    if (forzarOtro) elegir("otro");
  }, [forzarOtro, elegir]);

  const textoVence = (() => {
    if (!resuelto?.vencimiento) return null;
    if (p.opcion === 0) return t.pago.venceContado;
    const base = llenar(t.pago.vencePlazo, {
      fecha: fecha(resuelto.vencimiento),
    });
    return p.opcion !== "otro" && p.opcion !== null && !resuelto.pideFecha
      ? `${base} (${llenar(t.pago.desdeEmision, { n: p.opcion })})`
      : base;
  })();

  const confirmarTexto =
    p.opcion === 0 && p.yaPagada
      ? t.pago.confirmarPagada
      : t.pago.confirmarPlazo;
  const botonConfirmar = (clases: string) => (
    <button
      type="button"
      disabled={!p.puedeConfirmar || p.guardando}
      onClick={confirmar}
      className={clases}
    >
      {p.guardando ? (
        <LoaderCircle size={20} aria-hidden="true" className="animate-spin" />
      ) : (
        <Check size={20} strokeWidth={2.5} aria-hidden="true" />
      )}
      {p.guardando
        ? t.pago.guardando
        : p.puedeConfirmar
          ? confirmarTexto
          : t.pago.elegirParaConfirmar}
    </button>
  );
  const botonSaltar = (clases: string) => (
    <button type="button" onClick={onTerminar} className={clases}>
      {modo === "detalle" ? t.comun.cancelar : t.pago.saltar}
    </button>
  );

  const clasesPrimarioGrande = `${clasesBoton("primario", "grande")} bg-accent hover:bg-accent-strong`;
  const clasesPrimarioEscritorio = `${clasesBoton("primario", "grande")} w-full bg-accent hover:bg-accent-strong`;
  const clasesFantasma = clasesBoton("fantasma", "normal");

  const aMano = p.opcion === "otro";

  return (
    <Contenido className="gap-5 pb-44 md:gap-6 md:pb-12">
      <div className="flex flex-col gap-2">
        {paso && (
          <span className="num text-[13px] text-ink2">
            {llenar(t.resultado.paso, {
              actual: paso.actual,
              total: paso.total,
            })}
          </span>
        )}
        <Titulo>{t.pago.pregunta}</Titulo>
        {documento && (
          <p className="text-[15px] leading-normal text-ink2">
            {documento.emisor ?? t.resultado.sinProveedor}
            {documento.folio && (
              <>
                {" · "}
                <span className="font-mono text-[13px]">
                  {t.comun.numero} {documento.folio}
                </span>
              </>
            )}
            {documento.fecha && ` · ${fecha(documento.fecha)}`}
            {documento.total !== null && (
              <>
                {" · "}
                <strong className="font-semibold text-ink">
                  {pesos(documento.total)}
                </strong>
              </>
            )}
          </p>
        )}
      </div>

      {!listo && (
        <EstadoLecturaDocumento
          cargando={p.cargando}
          falloCargar={p.falloCargar}
          noEncontrado={p.noEncontrado}
          recargar={p.recargar}
          textoCargando={t.pago.cargando}
          altoBloque={50}
          bloques={2}
          onSalir={onTerminar}
        />
      )}

      {listo && !p.aplica && (
        <>
          <Vacio
            icono={<ReceiptText size={24} aria-hidden="true" />}
            titulo={t.pago.noAplicaTitulo}
          >
            {t.pago.noAplicaTexto}
          </Vacio>
          <button
            type="button"
            onClick={onTerminar}
            className={`${clasesBoton("primario", "grande")} bg-accent hover:bg-accent-strong md:self-start`}
          >
            {t.pago.seguir}
          </button>
        </>
      )}

      {listo && p.aplica && (
        <div className="flex flex-col gap-5 md:grid md:grid-cols-[minmax(0,1fr)_380px] md:items-start md:gap-x-8">
          <div className="flex max-w-[640px] flex-col gap-4">
            {p.falloGuardar && (
              <Fallo
                texto={t.comun.errorGuardar}
                onReintentar={
                  p.puedeConfirmar && !p.guardando ? confirmar : undefined
                }
              />
            )}

            {mostrarSugerencia && sugerencia && sugerida !== null && (
              <div className="flex flex-col gap-3 rounded-xl border border-accent bg-accent-soft p-4 text-accent-strong">
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium tracking-[0.02em]">
                    {t.pago.sugerencia}
                  </span>
                  <strong className="text-base leading-snug font-semibold">
                    {sugerencia.origen === "factura"
                      ? t.pago.segunFactura
                      : sugerencia.origen === "condicion"
                        ? t.pago.segunCondicion
                        : t.pago.segunProveedor}
                  </strong>
                  {sugerencia.vencimiento && (
                    <span className="text-sm leading-normal">
                      {llenar(t.pago.vencera, {
                        fecha: fecha(sugerencia.vencimiento),
                      })}
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={usar}
                    className={`${clasesBoton("primario", "normal")} bg-accent hover:bg-accent-strong`}
                  >
                    {llenar(t.pago.usar, {
                      plazo:
                        sugerida === "otro" && sugerencia.vencimiento
                          ? fecha(sugerencia.vencimiento)
                          : etiqueta(sugerida).toLowerCase(),
                    })}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDescartada(true)}
                    className={`${clasesBoton("fantasma", "normal")} text-accent-strong hover:bg-accent-soft hover:text-accent-strong`}
                  >
                    {t.pago.elegirOtro}
                  </button>
                </div>
              </div>
            )}

            {sinEmision && (
              <p className="rounded-xl bg-paper px-4 py-3 text-sm leading-normal text-ink2">
                {t.pago.sinEmision}
              </p>
            )}

            {!sinEmision && (
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-[13px] leading-snug font-medium text-ink2">
                  {t.pago.plazoDePago}
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  {OPCIONES.map((o) => {
                    const activa = p.opcion === o;
                    return (
                      <button
                        key={String(o)}
                        type="button"
                        aria-pressed={activa}
                        onClick={() => p.elegir(o)}
                        className={`h-[52px] rounded-lg text-[15px] ${activa ? "border-2 border-accent bg-accent-soft font-semibold text-accent-strong" : "border border-border-control bg-canvas font-medium text-ink"}`}
                      >
                        {etiqueta(o)}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {textoVence && (
              <p
                role="status"
                className="flex items-center gap-2 text-[15px] leading-normal"
              >
                <Calendar size={18} aria-hidden="true" className="shrink-0" />
                {textoVence}
              </p>
            )}

            {resuelto?.ofreceYaPagada && (
              <label className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl border border-border px-4 py-2">
                <input
                  type="checkbox"
                  checked={p.yaPagada}
                  onChange={(e) => p.cambiarYaPagada(e.target.checked)}
                  className="size-[22px] shrink-0 accent-accent"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-[15px] font-medium">
                    {t.pago.yaPagada}
                  </span>
                  <span className="text-[13px] text-ink2">
                    {t.pago.yaPagadaAyuda}
                  </span>
                </span>
              </label>
            )}

            {resuelto?.pideFecha && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="vence-fecha"
                  className="text-[13px] leading-snug font-medium text-ink2"
                >
                  {t.pago.fechaVence}
                </label>
                <input
                  id="vence-fecha"
                  type="date"
                  value={p.fecha}
                  onChange={(e) => p.cambiarFecha(e.target.value)}
                  className="h-12 rounded-md border border-border-control bg-canvas px-3 text-base text-ink"
                />
              </div>
            )}

            {resuelto && (
              <p className="text-xs leading-normal text-ink2">
                {aMano ? t.pago.aMano : t.pago.recordaremos}
              </p>
            )}
          </div>

          <div className="hidden flex-col gap-2 rounded-xl border border-border p-4 md:flex">
            {botonConfirmar(clasesPrimarioEscritorio)}
            {botonSaltar(`${clasesFantasma} w-full`)}
            {modo === "flujo" && (
              <p className="text-center text-xs leading-normal text-ink2">
                {t.pago.saltarNota}
              </p>
            )}
          </div>

          <div className="bg-canvas fixed inset-x-0 bottom-0 z-10 flex flex-col gap-1 px-4 pt-3 pb-4 shadow-vidrio md:hidden">
            {botonConfirmar(`${clasesPrimarioGrande} w-full`)}
            {botonSaltar(clasesFantasma)}
            {modo === "flujo" && (
              <p className="text-center text-xs leading-normal text-ink2">
                {t.pago.saltarNota}
              </p>
            )}
          </div>
        </div>
      )}
    </Contenido>
  );
}
