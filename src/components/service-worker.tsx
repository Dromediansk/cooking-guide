"use client";

import { useEffect } from "react";

/** Zapne offline režim a po každom otvorení appky uloží čerstvú verziu nákupu. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready)
      .then((registration) => registration.active?.postMessage("uloz-nakup"))
      .catch((error) => console.warn("Offline režim sa nezapol:", error));
  }, []);
  return null;
}
