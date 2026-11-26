"use client";

import type { AlertaAlza } from "@facturin/core";
import { Check, TrendingUp } from "lucide-react";
import { useId, useState } from "react";
import { useTextos } from "../../hooks/useTextos";
import { numero, pesos } from "../../lib/formato";
import { EntradaMonto } from "../Campos";
import { Aviso, Boton } from "../ui";

function porcentaje(v: number): string {
  return `${numero(v)}%`;
}

function llenar(plantilla: string, datos: Record<string, string>): string {
  return plantilla.replace(/\{(\w+)\}/g, (m, k: string) => datos[k] ?? m);
}

/**
 * Una alza de costo. Sugiere un precio de venta, pero nunca lo aplica: solo se guarda cuando la
 * persona lo confirma. "Ignorar" es estado de la pantalla que la contiene.
 */
export function TarjetaAlza({
  alerta,
  ignorada,
  onIgnorar,
  onGuardarPrecio,
  guardando,
  falloGuardar = false,
}: {
  alerta: AlertaAlza;
  ignorada: boolean;
  onIgnorar: () => void;
  onGuardarPrecio: (precio: number) => Promise<boolean>;
  guardando: boolean;
  falloGuardar?: boolean;
}) {
  const { t } = useTextos();
  const idPrecio = useId();
  const [precio, setPrecio] = useState<number | null>(null);
  const [anotado, setAnotado] = useState<number | null>(null);
  if (ignorada) return null;

  const { margen } = alerta;
  const precioValido = precio !== null && precio > 0;
  const guardar = async (valor: number) => {
    if (await onGuardarPrecio(valor)) setAnotado(valor);
  };

  return (
    <article className="flex flex-col gap-4 rounded-xl border border-border bg-canvas p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 text-[17px] leading-snug font-medium">{alerta.descripcion}</h3>
        <span className="num inline-flex h-[26px] items-center gap-1 rounded-full bg-attn-soft pr-2 pl-1.5 text-[13px] font-medium whitespace-nowrap text-attn">
          <TrendingUp size={14} aria-hidden="true" />+{pesos(alerta.diferencia)} · +{porcentaje(alerta.variacionPct)}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-3 rounded-lg bg-paper p-3">
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs text-ink2">{t.resultado.costoPorUnidad}</dt>
          <dd className="num text-base font-medium whitespace-nowrap md:text-[15px]">
            {pesos(alerta.costoAnterior)} → {pesos(alerta.costoNuevo)}
          </dd>
        </div>
        {margen && (
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-ink2">{t.resultado.tuMargen}</dt>
            <dd className="num text-base font-medium whitespace-nowrap md:text-[15px]">
              {porcentaje(margen.margenAntes)} → {porcentaje(margen.margenAhora)}
            </dd>
          </div>
        )}
      </dl>

      {margen === null ? (
        <div className="flex flex-col gap-3 rounded-lg border border-accent bg-accent-soft p-3 text-accent-strong">
          {anotado !== null ? (
            <p className="flex items-center gap-1.5 text-sm font-medium">
              <Check size={16} strokeWidth={2.5} aria-hidden="true" />
              {llenar(t.resultado.anotado, { precio: pesos(anotado) })}
            </p>
          ) : (
            <>
              <div className="flex flex-col gap-0.5">
                <strong className="text-[15px] font-semibold">{t.resultado.preguntaTitulo}</strong>
                <span className="text-sm leading-normal">{t.resultado.preguntaAyuda}</span>
              </div>
              <label htmlFor={idPrecio} className="text-[13px] leading-snug font-medium">
                {t.resultado.preguntaPrecio}
              </label>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <EntradaMonto id={idPrecio} placeholder="$" valor={precio} onCambiar={setPrecio} />
                <Boton
                  variante="primario"
                  className="h-12 bg-accent hover:bg-accent-strong md:h-10"
                  disabled={guardando || !precioValido}
                  onClick={() => precioValido && void guardar(precio)}
                >
                  {t.resultado.guardarPrecio}
                </Boton>
              </div>
              {falloGuardar && <Aviso tipo="error">{t.comun.errorGuardar}</Aviso>}
              <Boton variante="fantasma" className="self-start text-accent-strong" onClick={onIgnorar}>
                {t.resultado.ignorar}
              </Boton>
            </>
          )}
        </div>
      ) : (
        <>
          <p className="text-base leading-normal text-pretty md:text-[15px]">
            {llenar(t.resultado.subio, { diferencia: pesos(alerta.diferencia) })}{" "}
            {margen.precioSugerido !== null
              ? llenar(t.resultado.recuperas, { precio: pesos(margen.precioSugerido) })
              : t.resultado.margenAlcanza}
          </p>
          {anotado !== null ? (
            <p className="flex items-center gap-1.5 rounded-lg bg-ok-soft px-3 py-2 text-sm font-medium text-ok">
              <Check size={16} strokeWidth={2.5} aria-hidden="true" />
              {llenar(t.resultado.anotado, { precio: pesos(anotado) })}
            </p>
          ) : (
            margen.precioSugerido !== null && (
              <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2">
                <Boton
                  variante="primario"
                  className="h-12 bg-accent hover:bg-accent-strong md:h-11"
                  disabled={guardando}
                  onClick={() => void guardar(margen.precioSugerido!)}
                >
                  {llenar(t.resultado.vender, { precio: pesos(margen.precioSugerido) })}
                </Boton>
                <Boton className="h-12 md:h-11" onClick={onIgnorar}>
                  {t.resultado.ignorar}
                </Boton>
              </div>
            )
          )}
          {falloGuardar && <Aviso tipo="error">{t.comun.errorGuardar}</Aviso>}
          <p className="text-[13px] leading-snug text-ink2">{llenar(t.resultado.hoyVendes, { precio: pesos(margen.precioVenta) })}</p>
        </>
      )}
    </article>
  );
}
