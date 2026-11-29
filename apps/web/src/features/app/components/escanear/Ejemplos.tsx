"use client";

import { useState } from "react";
import { useTextos } from "../../hooks/useTextos";
import { cargarEjemplo, EJEMPLOS, type Ejemplo } from "../../logica/ejemplos";
import { Aviso, Boton, Tarjeta } from "../ui";

export function Ejemplos({ onArchivo, listo }: { onArchivo: (archivo: File) => void; listo: boolean }) {
  const { t } = useTextos();
  const [cargando, setCargando] = useState(false);
  const [fallo, setFallo] = useState(false);

  async function probar(ejemplo: Ejemplo) {
    setCargando(true);
    setFallo(false);
    try {
      onArchivo(await cargarEjemplo(ejemplo));
    } catch {
      setFallo(true);
    } finally {
      setCargando(false);
    }
  }

  return (
    <Tarjeta className="flex flex-col gap-3 p-4 md:p-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-base leading-tight font-medium">{t.ejemplos.titulo}</h2>
        <p className="text-sm text-ink2">{t.ejemplos.texto}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {EJEMPLOS.map((ejemplo) => (
          <Boton key={ejemplo.clave} disabled={!listo || cargando} onClick={() => void probar(ejemplo)}>
            {t.ejemplos[ejemplo.clave]}
          </Boton>
        ))}
      </div>
      {fallo && <Aviso tipo="error">{t.ejemplos.error}</Aviso>}
    </Tarjeta>
  );
}
