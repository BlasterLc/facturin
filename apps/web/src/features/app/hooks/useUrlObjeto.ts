"use client";

import { useEffect, useState } from "react";

/** Una URL `blob:` para mostrar la imagen, que se libera al cambiar o desmontar. */
export function useUrlObjeto(blob: Blob | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const nueva = URL.createObjectURL(blob);
    setUrl(nueva);
    return () => URL.revokeObjectURL(nueva);
  }, [blob]);
  return url;
}
