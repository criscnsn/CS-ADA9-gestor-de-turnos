/**
 * Cálculos de presentación de la Vista Cliente (`#10`). No cambian datos: el orden
 * FIFO y las reglas de negocio vienen del backend en `EstadoSistema`.
 */

/** Lugares de la fila con postes (3 carriles × 3); el resto espera en sillas. */
export const LUGARES_EN_FILA = 9;

/** Sillas visibles aunque estén vacías, para que la sala se lea como tal. */
export const SILLAS_MINIMAS = 6;

export const TIPOS_USUARIO = ["basico", "mago", "vaquero", "pintor"] as const;
export type TipoUsuario = (typeof TIPOS_USUARIO)[number];

/**
 * Personaje "al azar" pero fijo por turno: depende solo de la secuencia, así el
 * mismo turno se ve igual en cada render y en todas las ventanas.
 */
export function tipoUsuario(secuencia: number): TipoUsuario {
  return TIPOS_USUARIO[(Math.imul(secuencia, 2654435761) >>> 0) % TIPOS_USUARIO.length];
}

/**
 * Columna (1–3) de cada lugar en el zigzag: los carriles 1 y 3 avanzan de
 * izquierda a derecha y el del medio al revés, como una fila con postes.
 */
export function columnaEnFila(indice: number): number {
  const carril = Math.floor(indice / 3);
  const posicion = indice % 3;
  return carril === 1 ? 3 - posicion : posicion + 1;
}

/** Fila de la cuadrícula (1, 3 o 5) del carril; las cuerdas ocupan las pares. */
export function filaDeCarril(indice: number): number {
  return Math.floor(indice / 3) * 2 + 1;
}

export function textoDelante(delante: number): string {
  if (delante === 0) return "Eres el siguiente en la fila";
  return delante === 1 ? "Hay 1 persona delante de ti" : `Hay ${delante} personas delante de ti`;
}
