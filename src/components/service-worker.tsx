"use client";

import { useEffect } from "react";

/** Turns on offline mode and stores a fresh version of the shopping list each time the app opens. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready)
      .then((registration) => registration.active?.postMessage("store-shopping"))
      .catch((error) => console.warn("Offline mode did not start:", error));
  }, []);
  return null;
}
