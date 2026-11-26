"use client";

import { fechaLocal } from "@facturin/core";
import { Check, CreditCard, Copy, OctagonAlert, PackageX, Undo2 } from "lucide-react";
import { useTextos } from "../../hooks/useTextos";
import { usePagos } from "../../hooks/usePagos";
import type { FilaPago } from "../../logica/pagos";
import { diasHasta } from "../../lib/vencimiento";
import { fecha, pesos } from "../../lib/formato";
import { Contenido, Marco, Titulo } from "../Marco";
import { Boton } from "../ui";
import { Cargando, Fallo, Vacio } from "../flujo/Piezas";

type Textos = ReturnType<typeof useTextos>["t"];
type Clave = "vencidas" | "proximas" | "posteriores" | "sinPlazo" | "pagadas";

const GRUPOS: { clave: Clave; tono: "alerta" | "atencion" | "neutro" | "ok" }[] = [
  { clave: "vencidas", tono: "alerta" },
  { clave: "proximas", tono: "atencion" },
  { clave: "posteriores", tono: "neutro" },
  { clave: "sinPlazo", tono: "neutro" },
  { clave: "pagadas", tono: "ok" },
];

const CHIP = {
  alerta: "bg-urgent-soft text-urgent font-semibold",
  atencion: "bg-attn-soft text-attn font-medium",
  neutro: "bg-paper text-ink2 font-medium",
  ok: "bg-ok-soft text-ok font-medium",
};

function textoVencimiento(t: Textos, vencimiento: string, hoy: string): string {
  const d = diasHasta(vencimiento, hoy);
  if (d === 0) return t.vencimiento.venceHoy;
  if (d === 1) return t.vencimiento.venceManana;
  return d > 0 ? t.vencimiento.venceEn(d) : t.vencimiento.vencioHace(-d);
}

function Fila({
  fila,
  tono,
  hoy,
  guardando,
  onMarcar,
  onDeshacer,
}: {
  fila: FilaPago;
  tono: "alerta" | "atencion" | "neutro" | "ok";
  hoy: string;
  guardando: boolean;
  onMarcar: (id: string) => void;
  onDeshacer: (id: string) => void;
}) {
  const { t } = useTextos();
  const { registro, repetida, sinTotal, diferencias } = fila;
  const { documento, pago } = registro;
  const pagada = !!pago?.pagadoEn;
  const folio = documento.folio === null || documento.folio === undefined ? "" : String(documento.folio);

  let chip: string | null = null;
  if (pago) {
    chip = pagada ? t.pagos.pagadaEl(fecha(fechaLocal(new Date(pago.pagadoEn as string)))) : textoVencimiento(t, pago.vencimiento, hoy);
  }

  return (
    <li className={`flex flex-col gap-2 border-b border-border px-4 py-3 last:border-b-0 md:px-5 ${repetida ? "opacity-70" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[15px] leading-snug font-medium break-words">{documento.emisor ?? t.guardado.sinProveedor}</span>
          <span className="text-[13px] text-ink2">
            {t.guardado.folio} <span className="font-mono text-xs">{folio}</span>
          </span>
        </div>
        <span className={`text-base font-medium whitespace-nowrap tabular-nums md:text-lg ${repetida ? "line-through decoration-1" : ""}`}>
          {sinTotal ? t.pagos.sinTotal : pesos(documento.total)}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {chip && <span className={`inline-flex h-6 items-center rounded-full px-2 text-xs whitespace-nowrap ${CHIP[tono]}`}>{chip}</span>}
        {repetida && (
          <span className="inline-flex h-6 items-center gap-1 rounded-full bg-attn-soft px-2 text-xs font-medium text-attn">
            <Copy size={14} aria-hidden="true" />
            {t.pagos.copia}
          </span>
        )}
        {sinTotal && !chip && <span className="text-xs text-ink2">{t.pagos.sinTotal}</span>}
      </div>

      {diferencias.length > 0 && !pagada && (
        <div className="flex gap-2 rounded-lg bg-attn-soft px-3 py-2 text-[13px] leading-normal text-attn">
          <PackageX size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <div className="flex flex-col gap-0.5">
            <span className="font-medium">{t.pagos.diferenciasResumen}</span>
            <ul className="list-none">
              {diferencias.map((d) => (
                <li key={`${d.indice}-${d.motivo}`}>
                  {d.motivo === "falta" ? t.recepcion.falta : t.recepcion.danado}: {d.descripcion}
                </li>
              ))}
            </ul>
            <strong className="font-semibold">{t.pagos.notaCredito}</strong>
          </div>
        </div>
      )}

      {pago && !pagada && (
        <Boton variante="secundario" disabled={guardando} onClick={() => onMarcar(registro.id)} className="w-full md:w-auto md:self-start">
          <Check size={18} aria-hidden="true" />
          {t.pagos.marcarPagada}
        </Boton>
      )}
      {pago && pagada && (
        <Boton variante="fantasma" disabled={guardando} onClick={() => onDeshacer(registro.id)} className="self-start">
          <Undo2 size={18} aria-hidden="true" />
          {t.pagos.deshacer}
        </Boton>
      )}
    </li>
  );
}

export function Pagos() {
  const { t } = useTextos();
  const { pagos, cargando, falloCargar, recargar, marcarPagada, deshacer, guardando, falloGuardar } = usePagos();
  const hoy = fechaLocal(new Date());

  let cuerpo;
  if (falloCargar) {
    cuerpo = <Fallo texto={t.comun.errorCargar} onReintentar={recargar} />;
  } else if (cargando || !pagos) {
    cuerpo = <Cargando texto={t.pagos.cargando} altoBloque={80} bloques={3} />;
  } else {
    const total = GRUPOS.reduce((n, g) => n + pagos[g.clave].length, 0);
    if (total === 0) {
      cuerpo = (
        <Vacio icono={<CreditCard size={24} aria-hidden="true" />} titulo={t.pagos.vacio}>
          {""}
        </Vacio>
      );
    } else {
      const pendientes = [...pagos.vencidas, ...pagos.proximas, ...pagos.posteriores];
      const contadas = pendientes.filter((f) => !f.repetida).length;
      const copias = pendientes.length - contadas;
      const sumaSinPlazo = pagos.sinPlazo.filter((f) => !f.repetida).reduce((s, f) => s + (f.registro.documento.total ?? 0), 0);
      const masAdelante = pagos.totalPorPagar - pagos.totalVencido - pagos.totalProximas;

      cuerpo = (
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:gap-8">
          <aside className="md:sticky md:top-6 md:order-2 md:w-[320px] md:shrink-0">
            <section aria-labelledby="por-pagar" className="flex flex-col gap-3 rounded-xl border border-border bg-canvas p-4 md:rounded-2xl md:p-5">
              <div className="flex flex-col gap-1.5">
                <h2 id="por-pagar" className="text-[13px] leading-snug font-medium text-ink2">
                  {t.pagos.porPagar}
                </h2>
                <span className="text-[40px] leading-none font-medium tracking-[-0.02em] tabular-nums md:text-[44px]">{pesos(pagos.totalPorPagar)}</span>
                <span className="text-sm leading-normal text-ink2">{t.pagos.conPlazoSinPagar(contadas)}</span>
              </div>
              <dl className="hidden flex-col border-t border-border md:flex" aria-label={t.pagos.desglose}>
                <div className="flex justify-between gap-3 border-b border-border py-2.5">
                  <dt className="text-sm font-semibold text-urgent">{t.pagos.vencidas}</dt>
                  <dd className="font-semibold text-urgent tabular-nums">{pesos(pagos.totalVencido)}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-border py-2.5">
                  <dt className="text-sm font-medium text-attn">{t.pagos.proximas}</dt>
                  <dd className="font-medium tabular-nums">{pesos(pagos.totalProximas)}</dd>
                </div>
                <div className="flex justify-between gap-3 py-2.5">
                  <dt className="text-sm text-ink2">{t.pagos.posteriores}</dt>
                  <dd className="text-ink2 tabular-nums">{pesos(masAdelante)}</dd>
                </div>
              </dl>
              {copias > 0 && <p className="text-[13px] leading-normal text-attn">{t.pagos.copiaNoSuma(copias)}</p>}
              {pagos.sinPlazo.some((f) => !f.repetida) && <p className="text-[13px] leading-normal text-ink2">{t.pagos.sinPlazoAparte(pesos(sumaSinPlazo))}</p>}
            </section>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col gap-5 md:order-1">
            {GRUPOS.map(({ clave, tono }) => {
              const filas = pagos[clave];
              if (filas.length === 0) return null;
              const propias = filas.filter((f) => !f.repetida);
              const suma = propias.reduce((s, f) => s + (f.registro.documento.total ?? 0), 0);
              const alerta = tono === "alerta";
              return (
                <section key={clave} className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className={`flex items-center gap-2 text-base leading-snug font-semibold md:text-xl md:font-medium ${alerta ? "text-urgent" : "text-ink"}`}>
                      {alerta && <OctagonAlert size={18} aria-hidden="true" />}
                      {t.pagos[clave]}
                    </h2>
                    {propias.length > 0 && (
                      <span className="text-[13px] whitespace-nowrap text-ink2 tabular-nums">
                        {propias.length} · {pesos(suma)}
                      </span>
                    )}
                  </div>
                  <ul className={`flex list-none flex-col overflow-hidden rounded-xl border ${alerta ? "border-urgent-line/40 bg-urgent-soft/30" : "border-border"} ${clave === "pagadas" ? "bg-paper" : ""}`}>
                    {filas.map((fila) => (
                      <Fila key={fila.registro.id} fila={fila} tono={tono} hoy={hoy} guardando={guardando} onMarcar={marcarPagada} onDeshacer={deshacer} />
                    ))}
                  </ul>
                </section>
              );
            })}
            <p className="text-xs leading-normal text-ink2">{t.pagos.notaTotal}</p>
          </div>
        </div>
      );
    }
  }

  return (
    <Marco seccion="pagos">
      <Contenido className="gap-4">
        <Titulo>{t.pagos.titulo}</Titulo>
        {falloGuardar && <Fallo texto={t.comun.errorGuardar} />}
        {cuerpo}
      </Contenido>
    </Marco>
  );
}
