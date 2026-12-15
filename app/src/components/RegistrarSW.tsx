"use client";

import { useEffect } from "react";

/** Registra o service worker (necessário para o app ser instalável e abrir offline). */
export default function RegistrarSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/sw.js")
        // Aparelho já inscrito nos avisos: a inscrição fica com a conta que está usando o app.
        .then((reg) => reg.pushManager?.getSubscription())
        .then((s) => {
          if (s) fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s.toJSON()) }).catch(() => {});
        })
        .catch(() => {});
    }
  }, []);
  return null;
}
