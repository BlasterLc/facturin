"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Detalle } from "../../../../features/app/components/historial/Detalle";

function DetalleSegunEnlace() {
  return <Detalle id={useSearchParams().get("id")} />;
}

export default function PaginaDetalle() {
  return (
    <Suspense>
      <DetalleSegunEnlace />
    </Suspense>
  );
}
