"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Tela do pedido em andamento: busca o status de novo a cada 20 s (só com o app visível). */
export default function AtualizarPedido() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), 20_000);
    const aoVoltar = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [router]);
  return null;
}
