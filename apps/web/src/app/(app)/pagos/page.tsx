"use client";

import { Contenido, Marco, Titulo } from "../../../features/app/components/Marco";
import { useTextos } from "../../../features/app/hooks/useTextos";

/** Cáscara de Pagos: la pantalla real llega en la tarea 9. */
export default function PaginaPagos() {
  const { t } = useTextos();
  return (
    <Marco seccion="pagos">
      <Contenido>
        <Titulo>{t.pagos.titulo}</Titulo>
      </Contenido>
    </Marco>
  );
}
