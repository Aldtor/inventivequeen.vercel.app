import { useEffect, useState } from "react";

export function useCheckoutStatus() {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    fetch("/api/checkout-status", { signal: controller.signal, cache: "no-store" })
      .then(async (r) => r.ok && (await r.json()).available === true)
      .catch(() => false)
      .then((ok) => {
        if (active) setAvailable(ok);
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);
  return {
    available,
    check: () => {
      setAvailable(null);
      setAttempt((n) => n + 1);
    },
  };
}
