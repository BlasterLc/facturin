"use client";

import { Check, ChevronLeft, ChevronRight, Copy, Share, TriangleAlert } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useTextos } from "../../hooks/useTextos";
import { Contenido, Titulo } from "../Marco";
import { clasesBoton } from "../ui";
import { Fallo } from "./Piezas";

/** Cuánto dura el "Copiado" antes de volver a "Copiar". */
const MS_COPIADO = 2500;

/**
 * Mensaje al proveedor, armado por código y editable. "Copiar" siempre; "Compartir" solo si el
 * navegador tiene `navigator.share`. El texto editado (`editado`) lo guarda quien monta la pantalla,
 * para que sobreviva a volver y entrar de nuevo; mientras sea `null` se sigue a `mensaje`, y una vez
 * editado no se reescribe si `mensaje` cambia (por ejemplo, al cambiar de idioma). `onSeguir` es el paso
 * siguiente del flujo, si lo hay; `guardando` y `falloGuardar` son los de ese paso.
 */
export function MensajeProveedor({
  mensaje,
  editado,
  onEditar,
  onVolver,
  onSeguir,
  guardando = false,
  falloGuardar = false,
  modo = "flujo",
}: {
  mensaje: string;
  editado: string | null;
  onEditar: (texto: string) => void;
  onVolver: () => void;
  onSeguir?: () => void;
  guardando?: boolean;
  falloGuardar?: boolean;
  modo?: "flujo" | "detalle";
}) {
  const { t } = useTextos();
  const idTexto = useId();
  const texto = editado ?? mensaje;
  const [copiado, setCopiado] = useState(false);
  const [fallo, setFallo] = useState<"copiar" | "compartir" | null>(null);
  // `navigator` no existe al renderizar en el servidor: se decide ya montado.
  const [puedeCompartir, setPuedeCompartir] = useState(false);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setPuedeCompartir(typeof navigator !== "undefined" && typeof navigator.share === "function");
    return () => {
      if (temporizador.current) clearTimeout(temporizador.current);
    };
  }, []);

  const vacio = texto.trim() === "";

  const editar = (valor: string) => {
    onEditar(valor);
    setCopiado(false);
    setFallo(null);
  };

  const copiar = async () => {
    setFallo(null);
    try {
      if (!navigator.clipboard) throw new Error("Sin portapapeles");
      await navigator.clipboard.writeText(texto);
    } catch {
      // Sin permiso o sin portapapeles: se avisa y se puede seleccionar el texto a mano.
      setCopiado(false);
      setFallo("copiar");
      return;
    }
    setCopiado(true);
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => setCopiado(false), MS_COPIADO);
  };

  const compartir = async () => {
    setFallo(null);
    try {
      await navigator.share({ text: texto });
    } catch (error) {
      // Cerrar la hoja de compartir sin elegir nada no es un error.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setFallo("compartir");
    }
  };

  const botonSeguir = (clases: string) =>
    onSeguir && (
      <button type="button" disabled={guardando} onClick={onSeguir} className={clases}>
        {guardando ? t.recepcion.guardando : modo === "detalle" ? t.recepcion.guardarYVolver : t.recepcion.seguirPago}
        {!guardando && modo === "flujo" && <ChevronRight size={20} aria-hidden="true" />}
      </button>
    );

  return (
    <Contenido className="gap-4 pb-44 md:gap-6 md:pb-12">
      <button
        type="button"
        onClick={onVolver}
        className="-ml-3 flex h-11 w-fit items-center gap-1 rounded-lg px-2 text-sm font-medium text-ink2 hover:text-ink md:ml-0 md:px-0"
      >
        <ChevronLeft size={22} aria-hidden="true" />
        {t.recepcion.faltaTitulo}
      </button>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Titulo>{t.recepcion.mensaje}</Titulo>
          <p className="text-[15px] leading-normal text-ink2">{t.recepcion.mensajeSubtitulo}</p>
        </div>
        {botonSeguir(`${clasesBoton("primario", "grande")} hidden bg-accent px-6 hover:bg-accent-strong md:inline-flex`)}
      </div>

      <div className="flex flex-col gap-4 md:grid md:grid-cols-[minmax(0,1fr)_380px] md:items-start md:gap-8">
        {/* Siempre visible: el mensaje no reemplaza el reclamo formal ante el SII. */}
        <div
          role="note"
          className="flex gap-3 rounded-xl border border-urgent-line/40 bg-urgent-soft p-4 text-urgent md:col-start-2 md:row-start-1"
        >
          <TriangleAlert size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
          <div className="flex flex-col gap-1">
            <strong className="text-[15px] leading-snug font-semibold">{t.recepcion.avisoReclamoTitulo}</strong>
            <span className="text-sm leading-normal">{t.recepcion.avisoReclamo}</span>
          </div>
        </div>

        <div className="flex flex-col gap-4 md:col-start-1 md:row-start-1">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={idTexto} className="text-[13px] leading-snug font-medium text-ink2">
              {t.recepcion.mensajeEtiqueta}
            </label>
            <textarea
              id={idTexto}
              rows={17}
              value={texto}
              onChange={(e) => editar(e.target.value)}
              className="w-full resize-y rounded-md border border-border-control bg-canvas p-3 text-[15px] leading-normal text-ink"
            />
          </div>

          <div className={`grid gap-2 ${puedeCompartir ? "grid-cols-2" : "grid-cols-1"}`}>
            {puedeCompartir && (
              <button
                type="button"
                disabled={vacio}
                onClick={compartir}
                className={`${clasesBoton("primario", "grande")} bg-accent hover:bg-accent-strong`}
              >
                <Share size={20} aria-hidden="true" />
                {t.recepcion.compartir}
              </button>
            )}
            <button
              type="button"
              disabled={vacio}
              onClick={copiar}
              className={`${clasesBoton("secundario", "grande")} ${copiado ? "border-ok text-ok" : ""}`}
            >
              {copiado ? <Check size={20} strokeWidth={2.5} aria-hidden="true" /> : <Copy size={20} aria-hidden="true" />}
              {copiado ? t.recepcion.copiado : t.recepcion.copiar}
            </button>
          </div>

          {falloGuardar && <Fallo texto={t.comun.errorGuardar} />}
          <p role="status" className="sr-only">
            {copiado ? t.recepcion.copiado : ""}
          </p>
          {fallo && (
            <p role="alert" className="text-sm leading-normal text-urgent">
              {fallo === "copiar" ? t.recepcion.errorCopiar : t.recepcion.errorCompartir}
            </p>
          )}
          {puedeCompartir && <p className="text-xs leading-normal text-ink2">{t.recepcion.ayudaCompartir}</p>}
        </div>
      </div>

      {onSeguir && (
        <div className="bg-canvas fixed inset-x-0 bottom-0 z-10 flex flex-col gap-1 px-4 pt-3 pb-4 shadow-vidrio md:hidden">
          {botonSeguir(`${clasesBoton("primario", "grande")} bg-accent hover:bg-accent-strong`)}
        </div>
      )}
    </Contenido>
  );
}
