"use client";

import { mensajeDe, type RegistroDocumento } from "@facturin/core";
import { useState } from "react";
import { useConteo } from "../../hooks/useConteo";
import { useFlujo } from "../../hooks/useFlujo";
import { useTextos } from "../../hooks/useTextos";
import { useUrlObjeto } from "../../hooks/useUrlObjeto";
import { TIPOS_IMAGEN } from "../../lib/textos";
import { Marco } from "../Marco";
import { PostGuardado } from "../flujo/PostGuardado";
import { PantallaError, PantallaNoLeido } from "./Cierres";
import { PantallaInicio } from "./Inicio";
import { DialogoNube, PantallaLeyendo } from "./Leyendo";
import { PantallaRevision } from "./Revision";

// El controlador vive mientras la pestaña esté abierta; la foto también, para que al volver
// del historial a una revisión o a un error se pueda seguir mostrando y reintentar.
let imagenEnCurso: Blob | null = null;
let ultimoGuardado: RegistroDocumento | null = null;

const claves = new WeakMap<object, number>();
let siguienteClave = 0;
function claveDe(objeto: object): number {
  let clave = claves.get(objeto);
  if (clave === undefined) {
    clave = siguienteClave++;
    claves.set(objeto, clave);
  }
  return clave;
}

/** Flujo de escaneo: muestra la pantalla que corresponde a la fase del controlador. */
export function Escanear() {
  const { controlador, estado, error } = useFlujo();
  const { t, idioma } = useTextos();
  const { conteo, recargar } = useConteo();
  const [imagen, setImagenEstado] = useState<Blob | null>(imagenEnCurso);
  const [aviso, setAviso] = useState<string | null>(null);
  const urlImagen = useUrlObjeto(imagen);

  const setImagen = (blob: Blob | null) => {
    imagenEnCurso = blob;
    setImagenEstado(blob);
  };

  const leer = (blob: Blob) => {
    if (!controlador) return;
    setAviso(null);
    setImagen(blob);
    controlador.procesar(blob).catch(() => setAviso(t.cierres.errorTitulo));
  };

  const elegirArchivo = (archivo: File) => {
    if (!TIPOS_IMAGEN.includes(archivo.type)) {
      setAviso(t.escanear.soloImagenes);
      return;
    }
    leer(archivo);
  };

  const volver = () => {
    setImagen(null);
    controlador?.reiniciar();
  };

  const manual = () => {
    setImagen(null);
    controlador?.iniciarManual();
  };

  if (!controlador) {
    return (
      <Marco seccion="escanear">
        <PantallaInicio onArchivo={() => {}} onManual={() => {}} conteo={conteo} aviso={error && t.errores.iniciar} listo={false} />
      </Marco>
    );
  }

  switch (estado.fase) {
    case "leyendo":
      return (
        <Marco seccion="escanear" navegacion="marca">
          <PantallaLeyendo destino={estado.destino} urlImagen={urlImagen} onCancelar={() => controlador.cancelar()} />
        </Marco>
      );

    case "consentimiento":
      return (
        <Marco seccion="escanear" navegacion="marca">
          <PantallaLeyendo destino="dispositivo" urlImagen={urlImagen} enPausa />
          <DialogoNube
            motivo={estado.motivo}
            onResponder={(acepta) => controlador.responderConsentimiento(acepta)}
            onCerrar={() => {
              setImagen(null);
              controlador.cancelar();
            }}
            onActivada={() => {
              setImagen(null);
              controlador.cancelar();
            }}
          />
        </Marco>
      );

    case "revision":
      return (
        <Marco seccion="escanear" navegacion="ninguna">
          <PantallaRevision
            key={claveDe(estado)}
            estado={estado}
            urlImagen={estado.procedencia === "manual" ? null : urlImagen}
            onGuardar={async (documento) => {
              const registro = await controlador.guardar(documento);
              ultimoGuardado = registro;
              recargar();
            }}
            onDescartar={(editado) => {
              if (!editado || window.confirm(t.escanear.descartar)) volver();
            }}
            onAnalizarEnNube={
              estado.procedencia === "dispositivo" && imagen && !estado.validacion.ok
                ? (editado) => {
                    if (!editado || window.confirm(t.escanear.descartar)) leer(imagen);
                  }
                : null
            }
          />
        </Marco>
      );

    case "manual":
      return (
        <Marco seccion="escanear">
          <PantallaNoLeido onManual={manual} onVolver={volver} />
        </Marco>
      );

    case "error":
      return (
        <Marco seccion="escanear">
          <PantallaError
            mensaje={mensajeDe(estado, idioma)}
            onReintentar={estado.reintentable && imagen ? () => leer(imagen) : null}
            onManual={manual}
            onVolver={volver}
          />
        </Marco>
      );

    case "guardado":
      return (
        <PostGuardado
          key={estado.id}
          id={estado.id}
          registro={ultimoGuardado?.id === estado.id ? ultimoGuardado : null}
          onOtro={volver}
        />
      );

    default:
      return (
        <Marco seccion="escanear">
          <PantallaInicio onArchivo={elegirArchivo} onManual={manual} conteo={conteo} aviso={aviso ?? (error && t.errores.iniciar)} listo />
        </Marco>
      );
  }
}
