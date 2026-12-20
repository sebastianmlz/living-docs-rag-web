"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { isShareHash, sharedQuestion } from "@/lib/ask/share-link";

export type SharedQuestion = { id: number; text: string };

function cleanShareHash() {
  if (!isShareHash(window.location.hash)) return;
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${window.location.search}`,
  );
}

/**
 * Lee la pregunta del fragmento `#q=` al montar y en cada `hashchange`, y limpia
 * la barra de direcciones. Con `busy` en `true` ignora la pregunta pero limpia igual.
 */
export function useSharedQuestion(busy: boolean): SharedQuestion | null {
  const [shared, setShared] = useState<SharedQuestion | null>(null);
  const nextIdRef = useRef(0);
  const busyRef = useRef(busy);

  useLayoutEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    let cancelled = false;

    const readHash = (deferClean: boolean) => {
      const { hash } = window.location;
      if (!isShareHash(hash)) return;

      if (!busyRef.current) {
        const question = sharedQuestion(hash);
        if (question !== null) {
          nextIdRef.current += 1;
          setShared({ id: nextIdRef.current, text: question });
        }
      }

      if (deferClean) {
        // Espera a que termine el flush de efectos para que Next ya haya parcheado
        // `history.replaceState` y actualice su URL interna sin restaurar el fragmento.
        queueMicrotask(() => {
          if (!cancelled) cleanShareHash();
        });
      } else {
        cleanShareHash();
      }
    };

    readHash(true);

    const onHashChange = () => readHash(false);
    window.addEventListener("hashchange", onHashChange);
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  return shared;
}
