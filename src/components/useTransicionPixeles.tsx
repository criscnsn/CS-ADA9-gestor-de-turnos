import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/** Lado de cada cuadro de la rejilla, en píxeles CSS. */
// ponytail: cuadros grandes = menos elementos animados (~240 en 1920×1080 en vez de ~700).
const LADO_PX = 96;
/** Retraso del cuadro más alejado del centro: la onda va del centro hacia afuera. */
const RETRASO_MAX_MS = 320;
/** Desorden extra por cuadro para que el borde de la onda se vea pixelado, no circular. */
const DESORDEN_MS = 70;
/** Duración de la animación de cada cuadro (debe coincidir con `App.css`). */
const ANIMACION_MS = 200;
/** Tiempo total de una fase (cubrir o descubrir). */
export const FASE_MS = RETRASO_MAX_MS + DESORDEN_MS + ANIMACION_MS;

type Fase = "cubrir" | "descubrir" | null;

interface Rejilla {
  columnas: number;
  filas: number;
}

export function animacionesPermitidas(): boolean {
  // Sin matchMedia (pruebas en jsdom) o con "reducir movimiento", el cambio es instantáneo.
  return (
    typeof window.matchMedia === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function medirRejilla(): Rejilla {
  return {
    columnas: Math.ceil(window.innerWidth / LADO_PX),
    filas: Math.ceil(window.innerHeight / LADO_PX),
  };
}

/**
 * Transición de disolución por píxeles entre vistas: los cuadros cubren la pantalla
 * desde el centro hacia afuera, se aplica el cambio y luego se descubren igual.
 *
 * Devuelve la capa a renderizar y `cambiar(aplicar)`, que envuelve el cambio de vista.
 */
export function useTransicionPixeles() {
  // Al abrir la ventana se ve solo la mitad "descubrir", como revelado inicial.
  const [fase, setFase] = useState<Fase>(() => (animacionesPermitidas() ? "descubrir" : null));
  const [rejilla, setRejilla] = useState<Rejilla>(medirRejilla);
  const temporizador = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  useEffect(() => {
    if (fase !== "descubrir") return;
    temporizador.current = window.setTimeout(() => setFase(null), FASE_MS);
  }, [fase]);

  const cambiar = useCallback((aplicar: () => void) => {
    if (!animacionesPermitidas()) {
      aplicar();
      return;
    }
    setRejilla(medirRejilla());
    setFase("cubrir");
    window.clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(() => {
      aplicar();
      setFase("descubrir");
    }, FASE_MS);
  }, []);

  const retrasos = useMemo(() => {
    const { columnas, filas } = rejilla;
    const centroX = (columnas - 1) / 2;
    const centroY = (filas - 1) / 2;
    const distanciaMax = Math.hypot(centroX, centroY) || 1;
    return Array.from({ length: columnas * filas }, (_, indice) => {
      const distancia = Math.hypot(
        (indice % columnas) - centroX,
        Math.floor(indice / columnas) - centroY,
      );
      // ponytail: desorden pseudoaleatorio fijo por índice; basta para el borde pixelado.
      const desorden = ((indice * 7919) % 13) / 12;
      return Math.round((distancia / distanciaMax) * RETRASO_MAX_MS + desorden * DESORDEN_MS);
    });
  }, [rejilla]);

  const capa = fase ? (
    <div
      className={`sgt-pixeles sgt-pixeles--${fase}`}
      style={{ gridTemplateColumns: `repeat(${rejilla.columnas}, ${LADO_PX}px)` }}
      aria-hidden="true"
      data-testid="transicion-pixeles"
    >
      {retrasos.map((retraso, indice) => (
        <span
          key={indice}
          className="sgt-pixeles__cuadro"
          style={{ animationDelay: `${retraso}ms` }}
        />
      ))}
    </div>
  ) : null;

  return { capa, cambiar };
}
