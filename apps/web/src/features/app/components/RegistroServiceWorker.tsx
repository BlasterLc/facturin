"use client";

import { useEffect } from "react";
import { registrarServiceWorker } from "../../../lib/serviceWorker";

/** Registra el service worker al abrir las pantallas de la app. */
export function RegistroServiceWorker() {
  useEffect(() => {
    registrarServiceWorker(process.env.NODE_ENV === "production", navigator);
  }, []);
  return null;
}
