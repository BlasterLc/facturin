"use client";

import { textoHallazgo } from "../lib/hallazgo";
import { type Categoria, type DocumentoExtraido, type ItemDocumento, type TipoDocumento, type Validacion } from "@facturin/core";
import { ChevronDown, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useTextos } from "../hooks/useTextos";
import type { Textos } from "../idiomas";
import { hallazgosDelCampo, numero, pesos } from "../lib/formato";
import { opcionesCategoria, opcionesTipo } from "../lib/textos";
import { Campo, EntradaMonto, EntradaNumero, EntradaRut, EntradaTexto, clasesEntrada, type HallazgosCampo } from "./Campos";
import { Aviso, Boton } from "./ui";

const ITEM_VACIO: ItemDocumento = {
  codigo: null,
  descripcion: "",
  cantidad: null,
  precioUnitario: null,
  subtotal: null,
  descuento: null,
  flete: null,
  netoLinea: null,
  impuestoEspecifico: null,
};

type CampoItemNumerico = Exclude<keyof ItemDocumento, "codigo" | "descripcion">;

type ColumnaItem = { clave: CampoItemNumerico; titulo: string; tituloLargo: string; monto: boolean };

function columnasDe(t: Textos): ColumnaItem[] {
  return [
    { clave: "cantidad", titulo: t.campos.cantidadCorta, tituloLargo: t.campos.cantidad, monto: false },
    { clave: "precioUnitario", titulo: t.campos.precio, tituloLargo: t.campos.precioUnitario, monto: true },
    { clave: "subtotal", titulo: t.campos.subtotal, tituloLargo: t.campos.subtotal, monto: true },
    { clave: "descuento", titulo: t.campos.descuentoCorto, tituloLargo: t.campos.descuento, monto: true },
    { clave: "flete", titulo: t.campos.flete, tituloLargo: t.campos.flete, monto: true },
    { clave: "netoLinea", titulo: t.campos.netoLineaCorto, tituloLargo: t.campos.netoLinea, monto: true },
    { clave: "impuestoEspecifico", titulo: t.campos.impEspCorto, tituloLargo: t.campos.impuestoEspecifico, monto: true },
  ];
}

const VALIDACION_VACIA: Validacion = { ok: true, errores: [], advertencias: [], sugerencias: [] };

/**
 * Formulario editable de un documento. Cada cambio se entrega entero a `onCambiar`;
 * quien lo usa vuelve a validar y pasa la `validacion` para marcar los campos.
 */
export function FormularioDocumento({
  documento,
  onCambiar,
  validacion = VALIDACION_VACIA,
}: {
  documento: DocumentoExtraido;
  onCambiar: (documento: DocumentoExtraido) => void;
  validacion?: Validacion;
}) {
  const { t, idioma } = useTextos();
  const [ignoradas, setIgnoradas] = useState<number[]>([]);
  const h = (campo: string): HallazgosCampo => hallazgosDelCampo(validacion, campo);
  const cambiar = <K extends keyof DocumentoExtraido>(campo: K, valor: DocumentoExtraido[K]) =>
    onCambiar({ ...documento, [campo]: valor });

  const cambiarItem = (i: number, cambios: Partial<ItemDocumento>) =>
    cambiar(
      "items",
      documento.items.map((it, j) => (j === i ? { ...it, ...cambios } : it)),
    );
  const quitarItem = (i: number) => cambiar("items", documento.items.filter((_, j) => j !== i));
  const agregarItem = () => cambiar("items", [...documento.items, { ...ITEM_VACIO }]);

  const cambiarImpuesto = (i: number, cambios: Partial<{ nombre: string; monto: number }>) =>
    cambiar(
      "impuestosAdicionales",
      documento.impuestosAdicionales.map((imp, j) => (j === i ? { ...imp, ...cambios } : imp)),
    );

  const sugerencia = validacion.sugerencias.find((s) => s.campo === "neto" && !ignoradas.includes(s.sugerido));
  const fechaNoIso = documento.fecha !== null && !/^\d{4}-\d{2}-\d{2}$/.test(documento.fecha);
  const avisosItems = [...validacion.errores, ...validacion.advertencias].filter((x) => x.campo === "items");

  return (
    <div className="flex min-w-0 flex-col gap-8">
      <section aria-labelledby="titulo-datos" className="flex min-w-0 flex-col gap-4">
        <h2 id="titulo-datos" className="text-xl leading-tight font-medium tracking-[-0.005em]">
          {t.formulario.datos}
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fit,minmax(min(100%,160px),1fr))] md:gap-4">
          <Campo id="emisor" etiqueta={t.campos.proveedor} hallazgos={h("emisor")} className="col-span-2 md:col-span-1">
            <EntradaTexto id="emisor" valor={documento.emisor} onCambiar={(v) => cambiar("emisor", v)} hallazgos={h("emisor")} />
          </Campo>
          <Campo id="rut" etiqueta={t.campos.rut} hallazgos={h("rutEmisor")}>
            <EntradaRut id="rut" valor={documento.rutEmisor} onCambiar={(v) => cambiar("rutEmisor", v)} hallazgos={h("rutEmisor")} />
          </Campo>
          <Campo id="folio" etiqueta={t.campos.folio} hallazgos={h("folio")}>
            <EntradaTexto
              id="folio"
              inputMode="numeric"
              className="font-mono text-sm md:text-[13px]"
              valor={documento.folio}
              onCambiar={(v) => cambiar("folio", v)}
              hallazgos={h("folio")}
            />
          </Campo>
          <Campo id="fecha" etiqueta={t.campos.fecha} hallazgos={h("fecha")}>
            <input
              id="fecha"
              type="date"
              aria-invalid={h("fecha").errores.length > 0 || undefined}
              className={clasesEntrada(h("fecha"))}
              value={fechaNoIso ? "" : (documento.fecha ?? "")}
              onChange={(e) => cambiar("fecha", e.target.value === "" ? null : e.target.value)}
            />
            {fechaNoIso && <span className="text-[13px] text-ink2">{t.formulario.fechaLeida(documento.fecha ?? "")}</span>}
          </Campo>
          <Campo id="receptor" etiqueta={t.campos.receptor} hallazgos={h("receptor")} className="col-span-2 md:col-span-1">
            <EntradaTexto id="receptor" valor={documento.receptor} onCambiar={(v) => cambiar("receptor", v)} />
          </Campo>
          <Campo id="tipo" etiqueta={t.campos.tipo} hallazgos={h("tipoDocumento")} className="col-span-2 md:col-span-1">
            <select
              id="tipo"
              className={clasesEntrada(h("tipoDocumento"))}
              value={documento.tipoDocumento}
              onChange={(e) => cambiar("tipoDocumento", e.target.value as TipoDocumento)}
            >
              {opcionesTipo(t).map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.texto}
                </option>
              ))}
            </select>
          </Campo>
        </div>
      </section>

      <section aria-labelledby="titulo-items" className="flex min-w-0 flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="titulo-items" className="text-xl leading-tight font-medium tracking-[-0.005em]">
            {t.formulario.items}
          </h2>
          <Boton tamano="chico" onClick={agregarItem} className="max-md:hidden">
            <Plus size={16} aria-hidden="true" />
            {t.formulario.agregarItem}
          </Boton>
        </div>

        {documento.items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border-strong px-4 py-6 text-center text-sm text-ink2">
            {t.formulario.sinItems}
          </p>
        ) : (
          <>
            <TablaItemsEditable items={documento.items} validacion={validacion} onCambiar={cambiarItem} onQuitar={quitarItem} />
            <ListaItemsEditable items={documento.items} validacion={validacion} onCambiar={cambiarItem} onQuitar={quitarItem} />
          </>
        )}
        {avisosItems.map((x, i) => (
          <Aviso key={i} tipo={validacion.errores.includes(x) ? "error" : "advertencia"}>
            {textoHallazgo(x, idioma)}
          </Aviso>
        ))}
        <div className="hidden flex-col gap-2 md:flex">
          {validacion.advertencias
            .filter((x) => x.campo?.startsWith("items["))
            .map((x, i) => (
              <Aviso key={i} tipo="advertencia">
                <strong className="font-semibold">{t.formulario.revisarLinea(Number(/\d+/.exec(x.campo ?? "")?.[0] ?? 0) + 1)}</strong>{" "}
                {textoHallazgo(x, idioma).replace(/^(Línea|Line) \d+: /, "")}
              </Aviso>
            ))}
        </div>
        <Boton onClick={agregarItem} className="md:hidden">
          <Plus size={20} aria-hidden="true" />
          {t.formulario.agregarItem}
        </Boton>
      </section>

      <section aria-labelledby="titulo-montos" className="flex min-w-0 flex-col gap-4">
        <h2 id="titulo-montos" className="text-xl leading-tight font-medium tracking-[-0.005em]">
          {t.formulario.montos}
        </h2>
        <div className="grid grid-cols-2 items-start gap-3 md:grid-cols-[repeat(2,minmax(0,1fr))] md:gap-4">
          <Campo
            id="neto"
            etiqueta={t.campos.neto}
            hallazgos={h("neto")}
            className="col-span-2 md:col-span-1"
            despues={
              sugerencia && (
                <div className="flex flex-col gap-3 rounded-xl border border-accent bg-accent-soft px-4 py-3">
                  <p className="text-sm leading-normal text-accent-strong md:text-[13px]">
                    {t.formulario.netoProbable} <strong className="font-semibold">{pesos(sugerencia.sugerido)}</strong>:{" "}
                    {t.formulario.netoCoincide}
                  </p>
                  <div className="grid grid-cols-2 gap-2 md:flex">
                    <Boton variante="acento" tamano="chico" onClick={() => cambiar("neto", sugerencia.sugerido)}>
                      {t.formulario.aplicar(pesos(sugerencia.sugerido))}
                    </Boton>
                    <Boton
                      variante="fantasma"
                      tamano="chico"
                      className="text-accent-strong hover:bg-transparent hover:text-accent"
                      onClick={() => setIgnoradas((x) => [...x, sugerencia.sugerido])}
                    >
                      {t.resultado.ignorar}
                    </Boton>
                  </div>
                </div>
              )
            }
          >
            <EntradaMonto id="neto" valor={documento.neto} onCambiar={(v) => cambiar("neto", v)} hallazgos={h("neto")} />
          </Campo>
          <Campo id="iva" etiqueta={t.campos.iva} hallazgos={h("iva")} className="col-span-2 md:col-span-1">
            <EntradaMonto id="iva" valor={documento.iva} onCambiar={(v) => cambiar("iva", v)} hallazgos={h("iva")} />
          </Campo>
          <Campo id="exento" etiqueta={t.campos.exento} hallazgos={h("exento")}>
            <EntradaMonto id="exento" valor={documento.exento} onCambiar={(v) => cambiar("exento", v)} hallazgos={h("exento")} />
          </Campo>
          <Campo id="envases" etiqueta={t.campos.envases} hallazgos={h("depositoEnvases")}>
            <EntradaMonto
              id="envases"
              valor={documento.depositoEnvases}
              onCambiar={(v) => cambiar("depositoEnvases", v)}
              hallazgos={h("depositoEnvases")}
            />
          </Campo>
          {documento.impuestosAdicionales.map((imp, i) => (
            <div key={i} className="flex min-w-0 flex-col gap-1.5">
              <div className="-my-[3px] flex min-w-0 items-center gap-1">
                <input
                  aria-label={t.formulario.nombreImpuesto(i + 1)}
                  value={imp.nombre}
                  onChange={(e) => cambiarImpuesto(i, { nombre: e.target.value })}
                  className="h-6 min-w-0 flex-1 rounded bg-transparent text-[13px] font-medium text-ink2 hover:bg-paper"
                />
                <button
                  type="button"
                  aria-label={t.formulario.quitarImpuesto(imp.nombre || t.formulario.elImpuesto)}
                  onClick={() => cambiar("impuestosAdicionales", documento.impuestosAdicionales.filter((_, j) => j !== i))}
                  className="flex size-6 shrink-0 items-center justify-center rounded text-muted hover:bg-paper hover:text-urgent"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
              <EntradaMonto
                aria-label={imp.nombre || t.formulario.impuestoN(i + 1)}
                valor={imp.monto}
                onCambiar={(v) => cambiarImpuesto(i, { monto: v ?? 0 })}
                hallazgos={h(`impuestosAdicionales[${i}].monto`)}
              />
            </div>
          ))}
          <Campo id="categoria" etiqueta={t.campos.categoria} className="col-span-2 md:col-span-1">
            <select
              id="categoria"
              className={clasesEntrada()}
              value={documento.categoria}
              onChange={(e) => cambiar("categoria", e.target.value as Categoria)}
            >
              {opcionesCategoria(t).map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.texto}
                </option>
              ))}
            </select>
          </Campo>
          <div className="col-span-2 flex min-w-0 flex-col gap-2">
            {h("impuestosAdicionales").advertencias.map((x, i) => (
              <Aviso key={i} tipo="advertencia">
                {textoHallazgo(x, idioma)}
              </Aviso>
            ))}
            <button
              type="button"
              onClick={() =>
                cambiar("impuestosAdicionales", [...documento.impuestosAdicionales, { nombre: t.formulario.otroImpuesto, monto: 0 }])
              }
              className="inline-flex h-11 items-center gap-2 self-start rounded-lg px-1 text-[15px] font-medium text-accent hover:text-accent-strong md:h-8 md:text-[13px]"
            >
              <Plus size={16} aria-hidden="true" />
              {t.formulario.agregarImpuesto}
            </button>
          </div>
          <Campo id="total" etiqueta={t.campos.total} hallazgos={h("total")} className="col-span-2 pt-2 md:col-[1/-1]">
            <EntradaMonto
              id="total"
              valor={documento.total}
              onCambiar={(v) => cambiar("total", v)}
              hallazgos={h("total")}
              className="!h-14 !text-[32px] tracking-[-0.02em] md:!h-16 md:px-4 md:!text-5xl"
            />
          </Campo>
        </div>
      </section>
    </div>
  );
}

type PropsItems = {
  items: ItemDocumento[];
  validacion: Validacion;
  onCambiar: (i: number, cambios: Partial<ItemDocumento>) => void;
  onQuitar: (i: number) => void;
};

function hallazgosItem(validacion: Validacion, i: number, clave: string): HallazgosCampo {
  return hallazgosDelCampo(validacion, `items[${i}].${clave}`);
}

function TablaItemsEditable({ items, validacion, onCambiar, onQuitar }: PropsItems) {
  const { t } = useTextos();
  const columnas = columnasDe(t);
  const celda = "border-b border-border px-1.5 py-1.5";
  return (
    <div className="hidden min-w-0 overflow-x-auto rounded-xl border border-border md:block">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th scope="col" className="w-20 border-b border-border px-2 py-2 text-left text-[13px] font-medium whitespace-nowrap text-ink2">
              {t.campos.codigo}
            </th>
            <th scope="col" className="border-b border-border px-2 py-2 text-left text-[13px] font-medium text-ink2">
              {t.campos.descripcion}
            </th>
            {columnas.map((c) => (
              <th
                key={c.clave}
                scope="col"
                className={`border-b border-border px-2 py-2 text-right text-[13px] font-medium whitespace-nowrap text-ink2 ${c.clave === "cantidad" ? "w-16" : "w-24"}`}
              >
                <abbr title={c.tituloLargo} className="no-underline">
                  {c.titulo}
                </abbr>
              </th>
            ))}
            <th scope="col" className="w-10 border-b border-border">
              <span className="sr-only">{t.formulario.quitar}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={i} className="hover:bg-paper">
              <td className={celda}>
                <EntradaTexto
                  aria-label={t.formulario.codigoLinea(i + 1)}
                  valor={it.codigo}
                  onCambiar={(v) => onCambiar(i, { codigo: v })}
                  className="!h-9 px-2 font-mono !text-xs"
                />
              </td>
              <td className={celda}>
                <input
                  aria-label={t.formulario.descripcionLinea(i + 1)}
                  value={it.descripcion}
                  onChange={(e) => onCambiar(i, { descripcion: e.target.value })}
                  className={clasesEntrada(undefined, "!h-9 px-2 !text-[13px]")}
                />
              </td>
              {columnas.map((c) => {
                const hc = hallazgosItem(validacion, i, c.clave);
                const Entrada = c.monto ? EntradaMonto : EntradaNumero;
                return (
                  <td key={c.clave} className={celda}>
                    <Entrada
                      aria-label={t.formulario.campoDeLinea(c.tituloLargo, i + 1)}
                      valor={it[c.clave]}
                      onCambiar={(v) => onCambiar(i, { [c.clave]: v })}
                      hallazgos={hc}
                      className={`!h-9 px-2 text-right !text-[13px] ${c.clave === "netoLinea" ? "" : "!font-normal"}`}
                    />
                  </td>
                );
              })}
              <td className={`${celda} text-center`}>
                <button
                  type="button"
                  aria-label={t.formulario.quitarLinea(i + 1)}
                  onClick={() => onQuitar(i)}
                  className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-urgent-soft hover:text-urgent"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ListaItemsEditable({ items, validacion, onCambiar, onQuitar }: PropsItems) {
  const { t, idioma } = useTextos();
  const columnas = columnasDe(t);
  const [abierto, setAbierto] = useState<number | null>(null);
  return (
    <ul className="flex flex-col overflow-hidden rounded-xl border border-border md:hidden">
      {items.map((it, i) => {
        const avisos = [...validacion.errores, ...validacion.advertencias].filter((x) => x.campo?.startsWith(`items[${i}]`));
        const estaAbierto = abierto === i;
        return (
          <li key={i} className="flex min-w-0 flex-col gap-2 border-b border-border px-4 py-3 last:border-b-0">
            <button
              type="button"
              aria-expanded={estaAbierto}
              onClick={() => setAbierto(estaAbierto ? null : i)}
              className="flex w-full min-w-0 items-start justify-between gap-3 text-left"
            >
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[15px] leading-snug font-medium break-words">
                  {it.descripcion || t.formulario.lineaSinDescripcion(i + 1)}
                </span>
                <span className="num text-[13px] leading-snug text-ink2">
                  {numero(it.cantidad) || "?"} × {pesos(it.precioUnitario)}
                  {it.codigo && (
                    <>
                      {" "}
                      · {t.campos.codigoMinuscula} <span className="font-mono text-xs">{it.codigo}</span>
                    </>
                  )}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1">
                <span className="num text-base font-medium whitespace-nowrap">{pesos(it.netoLinea ?? it.subtotal)}</span>
                <ChevronDown size={18} aria-hidden="true" className={`text-muted transition-transform ${estaAbierto ? "rotate-180" : ""}`} />
              </span>
            </button>
            {avisos.map((x, j) => (
              <Aviso key={j} tipo={validacion.errores.includes(x) ? "error" : "advertencia"}>
                <strong className="font-semibold">{t.formulario.revisar}</strong> {textoHallazgo(x, idioma).replace(/^(Línea|Line) \d+: /, "")}
              </Aviso>
            ))}
            {estaAbierto && (
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="col-span-2 flex min-w-0 flex-col gap-1.5">
                  <label htmlFor={`item-${i}-descripcion`} className="text-[13px] font-medium text-ink2">
                    {t.campos.descripcion}
                  </label>
                  <input
                    id={`item-${i}-descripcion`}
                    value={it.descripcion}
                    onChange={(e) => onCambiar(i, { descripcion: e.target.value })}
                    className={clasesEntrada()}
                  />
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <label htmlFor={`item-${i}-codigo`} className="text-[13px] font-medium text-ink2">
                    {t.campos.codigo}
                  </label>
                  <EntradaTexto
                    id={`item-${i}-codigo`}
                    valor={it.codigo}
                    onCambiar={(v) => onCambiar(i, { codigo: v })}
                    className="font-mono text-sm"
                  />
                </div>
                {columnas.map((c) => {
                  const Entrada = c.monto ? EntradaMonto : EntradaNumero;
                  return (
                    <div key={c.clave} className="flex min-w-0 flex-col gap-1.5">
                      <label htmlFor={`item-${i}-${c.clave}`} className="text-[13px] font-medium text-ink2">
                        {c.tituloLargo}
                      </label>
                      <Entrada
                        id={`item-${i}-${c.clave}`}
                        valor={it[c.clave]}
                        onCambiar={(v) => onCambiar(i, { [c.clave]: v })}
                        hallazgos={hallazgosItem(validacion, i, c.clave)}
                      />
                    </div>
                  );
                })}
                <Boton variante="peligro" onClick={() => onQuitar(i)} className="col-span-2">
                  <Trash2 size={18} aria-hidden="true" />
                  {t.formulario.quitarEstaLinea}
                </Boton>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
