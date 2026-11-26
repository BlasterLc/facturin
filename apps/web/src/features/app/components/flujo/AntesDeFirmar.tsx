"use client";

import { Check, Copy, LoaderCircle, Package, PackageX, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useRecepcion } from "../../hooks/useRecepcion";
import { useTextos } from "../../hooks/useTextos";
import { estadoValidacion, fecha, numero, pesos } from "../../lib/formato";
import { RUTA_HISTORIAL } from "../../rutas";
import { Contenido, Titulo } from "../Marco";
import { clasesBoton } from "../ui";
import { FaltaAlgo } from "./FaltaAlgo";
import { MensajeProveedor } from "./MensajeProveedor";
import { EstadoLecturaDocumento, Fallo, Vacio, llenar } from "./Piezas";

type Vista = "conteo" | "falta" | "mensaje";

/**
 * Antes de firmar: ayuda para contar lo que llegó. "Llegó todo" guarda una recepción sin diferencias;
 * "Revisar después" no guarda nada. "Falta algo" abre el conteo por producto.
 */
export function AntesDeFirmar({
  id,
  paso,
  onTerminar,
  modo = "flujo",
}: {
  id: string;
  paso?: { actual: number; total: number };
  onTerminar: (resultado: "recibida" | "despues") => void;
  modo?: "flujo" | "detalle";
}) {
  const { t } = useTextos();
  const r = useRecepcion(id);
  const [vista, setVista] = useState<Vista>("conteo");
  // Ayuda para contar: no se guarda ni cambia la recepción.
  const [contados, setContados] = useState<Record<number, boolean>>({});
  // Texto editado del mensaje, atado a las diferencias con que se editó: si cambian, se descarta.
  const [edicion, setEdicion] = useState<{ firma: string; texto: string } | null>(null);
  const firma = JSON.stringify(r.diferencias);
  const mensajeEditado = edicion && edicion.firma === firma ? edicion.texto : null;

  const documento = r.registro?.documento;
  const listo = !r.cargando && !r.noEncontrado && !r.falloCargar && r.registro !== null;
  const lineas = r.lineas.filter((l) => l.contable);
  const sinItems = lineas.length === 0;
  const nContados = lineas.filter((l) => contados[l.indice]).length;
  const todoContado = !sinItems && nContados === lineas.length;
  const repetida = r.repetida;

  const llegoTodo = async () => {
    if (await r.llegoTodo()) onTerminar("recibida");
  };

  if (vista === "falta" && listo && r.aplica) {
    return (
      <FaltaAlgo
        r={r}
        paso={paso}
        onVolver={() => setVista("conteo")}
        onMensaje={() => setVista("mensaje")}
        onGuardado={() => onTerminar("recibida")}
      />
    );
  }

  // Sin diferencias no hay mensaje que ofrecer.
  if (vista === "mensaje" && listo && r.aplica && r.mensaje !== "") {
    return (
      <MensajeProveedor
        mensaje={r.mensaje}
        editado={mensajeEditado}
        onEditar={(texto) => setEdicion({ firma, texto })}
        onVolver={() => setVista("falta")}
        // Lo contado se guarda al seguir, así se pudo abrir el mensaje sin guardar antes.
        onSeguir={async () => {
          if (await r.guardar()) onTerminar("recibida");
        }}
        guardando={r.guardando}
        falloGuardar={r.falloGuardar}
        modo={modo}
      />
    );
  }

  const botonLlegoTodo = (clases: string) => (
    <button type="button" disabled={r.guardando} onClick={llegoTodo} className={clases}>
      {r.guardando ? <LoaderCircle size={20} aria-hidden="true" className="animate-spin" /> : <Check size={20} strokeWidth={2.5} aria-hidden="true" />}
      {r.guardando ? t.recepcion.guardando : t.recepcion.llegoTodo}
    </button>
  );
  const botonDespues = (clases: string) => (
    <button type="button" onClick={() => onTerminar("despues")} className={clases}>
      {modo === "detalle" ? t.comun.cancelar : t.recepcion.revisarDespues}
    </button>
  );
  const botonFalta = (clases: string) => (
    <button type="button" onClick={() => setVista("falta")} className={clases}>
      <Package size={20} aria-hidden="true" />
      {t.recepcion.faltaAlgo}
    </button>
  );

  const clasesPrimarioGrande = `${clasesBoton("primario", "grande")} bg-accent hover:bg-accent-strong`;
  const clasesPrimarioEscritorio = `${clasesBoton("primario", "grande")} w-full bg-accent hover:bg-accent-strong`;
  const clasesFantasma = clasesBoton("fantasma", "normal");
  const clasesSecundario = `${clasesBoton("secundario", "grande")} w-full`;

  return (
    <Contenido className="gap-5 pb-44 md:gap-6 md:pb-12">
      <div className="flex flex-col gap-2">
        {paso && <span className="num text-[13px] text-ink2">{llenar(t.resultado.paso, { actual: paso.actual, total: paso.total })}</span>}
        <Titulo>{t.recepcion.titulo}</Titulo>
        {documento && (
          <p className="text-[15px] leading-normal text-ink2">
            {documento.emisor ?? t.resultado.sinProveedor}
            {documento.folio && (
              <>
                {" · "}
                {t.resultado.factura} <span className="font-mono text-[13px]">{t.comun.numero} {documento.folio}</span>
              </>
            )}
          </p>
        )}
        <p className="text-[15px] leading-normal text-pretty text-ink2">{t.recepcion.subtitulo}</p>
      </div>

      {!listo && (
        <EstadoLecturaDocumento
          cargando={r.cargando}
          falloCargar={r.falloCargar}
          noEncontrado={r.noEncontrado}
          recargar={r.recargar}
          textoCargando={t.recepcion.cargandoProductos}
          altoBloque={240}
          onSalir={() => onTerminar("despues")}
        />
      )}

      {listo && !r.aplica && (
        <>
          <Vacio icono={<PackageX size={24} aria-hidden="true" />} titulo={t.recepcion.noAplicaTitulo}>
            {t.recepcion.noAplicaTexto}
          </Vacio>
          <button type="button" onClick={() => onTerminar("despues")} className={`${clasesBoton("primario", "grande")} bg-accent hover:bg-accent-strong md:self-start`}>
            {t.recepcion.seguir}
          </button>
        </>
      )}

      {listo && r.aplica && documento && (
        <div className="flex flex-col gap-5 md:grid md:grid-cols-[minmax(0,1fr)_380px] md:grid-rows-[auto_auto_auto_1fr] md:gap-x-8 md:gap-y-4">
          <div className="flex flex-col gap-3 md:col-start-2 md:row-start-1">
            {r.falloGuardar && <Fallo texto={t.comun.errorGuardar} />}
            <CuentasCuadran estado={estadoValidacion(r.registro!.validacion)} total={documento.total} />
            {repetida && (
              <div role="note" className="flex gap-3 rounded-xl bg-attn-soft p-4 text-attn">
                <Copy size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
                <div className="flex flex-col gap-1.5">
                  <strong className="text-[15px] leading-snug font-semibold">{t.resultado.repetidaTitulo}</strong>
                  <span className="text-sm leading-normal">
                    {llenar(repetida.regla === "mismo-folio" ? t.resultado.repetidaMismoFolio : t.resultado.repetidaMismoTotal, {
                      folio: repetida.folio ?? "",
                      fecha: fecha(repetida.fecha),
                    })}
                  </span>
                  <Link href={RUTA_HISTORIAL} className="self-start text-sm font-medium underline">
                    {t.resultado.verHistorial}
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div className="md:col-start-1 md:row-span-4 md:row-start-1">
            {sinItems ? (
              <Vacio icono={<Package size={24} aria-hidden="true" />} titulo={t.recepcion.sinItemsTitulo}>
                {t.recepcion.sinItemsTexto}
              </Vacio>
            ) : (
              <section aria-labelledby="contar" className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 id="contar" className="text-xl leading-snug font-medium tracking-[-0.005em]">
                    {t.recepcion.marcaTitulo}
                  </h2>
                  <span role="status" className="num text-[13px] whitespace-nowrap text-ink2">
                    {llenar(t.recepcion.contados, { n: nContados, total: lineas.length })}
                  </span>
                </div>
                <ul className="flex flex-col overflow-hidden rounded-xl border border-border">
                  {lineas.map((l) => (
                    <li key={l.indice} className="border-b border-border last:border-b-0">
                      <label
                        className={`flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 ${contados[l.indice] ? "bg-ok-soft" : "bg-canvas"}`}
                      >
                        <input
                          type="checkbox"
                          checked={!!contados[l.indice]}
                          onChange={(e) => setContados((p) => ({ ...p, [l.indice]: e.target.checked }))}
                          className="size-[22px] shrink-0 accent-ok"
                        />
                        <span className="num min-w-9 shrink-0 text-base font-semibold">{l.cantidad === null ? "—" : numero(l.cantidad)}</span>
                        <span className="text-[15px] leading-snug">{l.descripcion}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                {todoContado && (
                  <p role="status" className="flex items-center gap-2 rounded-xl bg-ok-soft px-4 py-3 text-sm font-medium text-ok">
                    <Check size={18} strokeWidth={2.5} aria-hidden="true" />
                    {t.recepcion.contasteTodo}
                  </p>
                )}
              </section>
            )}
          </div>

          <div className="hidden flex-col gap-2 rounded-xl border border-border p-4 md:col-start-2 md:row-start-2 md:flex">
            {botonLlegoTodo(clasesPrimarioEscritorio)}
            {botonDespues(`${clasesFantasma} w-full`)}
            {modo === "flujo" && <p className="text-center text-xs leading-normal text-ink2">{t.recepcion.revisarDespuesNota}</p>}
          </div>

          {!sinItems && <div className="md:col-start-2 md:row-start-3">{botonFalta(clasesSecundario)}</div>}

          <div className="bg-canvas fixed inset-x-0 bottom-0 z-10 flex flex-col gap-1 px-4 pt-3 pb-4 shadow-vidrio md:hidden">
            {botonLlegoTodo(clasesPrimarioGrande)}
            {botonDespues(clasesFantasma)}
            {modo === "flujo" && <p className="text-center text-xs leading-normal text-ink2">{t.recepcion.revisarDespuesNota}</p>}
          </div>
        </div>
      )}
    </Contenido>
  );
}

/** Si las cuentas de la factura cuadran; solo informa, nunca bloquea. */
function CuentasCuadran({ estado, total }: { estado: ReturnType<typeof estadoValidacion>; total: number | null }) {
  const { t } = useTextos();
  if (estado === "cuadra") {
    return (
      <div className="flex flex-col gap-1.5 rounded-xl border border-border px-4 py-3">
        <span className="inline-flex h-6 w-fit items-center gap-1 rounded-full bg-ok-soft pr-2 pl-1.5 text-xs font-medium text-ok">
          <Check size={14} strokeWidth={2.5} aria-hidden="true" />
          {t.recepcion.cuadraTitulo}
        </span>
        <span className="text-sm leading-normal text-ink2">{llenar(t.recepcion.cuadraTexto, { total: total === null ? "—" : pesos(total) })}</span>
      </div>
    );
  }
  return (
    <div role="note" className="flex gap-3 rounded-xl bg-attn-soft p-4 text-attn">
      <TriangleAlert size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
      <div className="flex flex-col gap-1">
        <strong className="text-[15px] leading-snug font-semibold">{t.recepcion.noCuadraTitulo}</strong>
        <span className="text-sm leading-normal">{t.recepcion.noCuadraTexto}</span>
      </div>
    </div>
  );
}
