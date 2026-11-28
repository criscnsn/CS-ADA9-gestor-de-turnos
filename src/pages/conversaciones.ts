import texto from "./conversaciones.txt?raw";

/** Frases de los clientes en la ventanilla: las líneas numeradas ("1. …") del txt. */
export const CONVERSACIONES = [...texto.matchAll(/^\d+\.\s+(.+?)\s*$/gm)].map((m) => m[1]);

/**
 * Frase "al azar" de un turno. Sale de su secuencia y no de Math.random para que no cambie
 * cada vez que la pantalla se vuelve a dibujar (por ejemplo, al sellar).
 */
export function fraseDeTurno(secuencia: number): string {
  return CONVERSACIONES[(Math.imul(secuencia, 2246822519) >>> 0) % CONVERSACIONES.length];
}
