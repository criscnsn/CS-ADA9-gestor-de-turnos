import { useMemo } from "react";

/**
 * Filtro de monitor CRT sobre toda la app: líneas de barrido curvadas con ojo de pescado,
 * rejilla de apertura RGB, tubo con esquinas redondeadas, viñeta, reflejo y barra de
 * refresco. Es una capa decorativa encima de todo que no recibe clics ni cambia el
 * contenido; las líneas se calculan una sola vez, así que no cuesta nada al animar.
 */

/** Cantidad de líneas de barrido de arriba a abajo. */
const LINEAS = 320;
/** Cuánto se curvan las líneas hacia afuera (abombado del ojo de pescado). */
const CURVA = 0.16;
/** Puntos por línea: suficientes para que la curva se vea lisa. */
const MUESTRAS = 24;

/** Ojo de pescado: líneas más separadas al centro y más juntas hacia las orillas. */
const ojo = (t: number) => Math.sin((t * Math.PI) / 2);

/** Lleva -1..1 al viewBox 0..1000. */
const aVista = (t: number) => (500 + 500 * t).toFixed(1);

/** Una sola ruta con todas las líneas de barrido curvadas (más liviano que cientos de elementos). */
function trazarBarrido(): string {
  const partes: string[] = [];
  // Cada línea toca los costados en sus extremos y se abomba hacia afuera en el medio; lo
  // que sobresale queda fuera de la pantalla, así no quedan huecos en las esquinas.
  const punto = (u: number, v: number) => {
    const x = ojo(u) * (1 + CURVA * (1 - v * v));
    const y = ojo(v) * (1 + CURVA * (1 - u * u));
    return `${aVista(x)} ${aVista(y)}`;
  };
  for (let j = 0; j <= LINEAS; j++) {
    const v = -1 + (2 * j) / LINEAS;
    for (let paso = 0; paso <= MUESTRAS; paso++) {
      const u = -1 + (2 * paso) / MUESTRAS;
      partes.push(`${paso === 0 ? "M" : "L"}${punto(u, v)}`);
    }
  }
  return partes.join("");
}

const BARRIDO = trazarBarrido();

export function FiltroPantalla() {
  return (
    <div className="sgt-filtro-pantalla" aria-hidden="true" data-testid="filtro-pantalla">
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="none">
        <path d={BARRIDO} />
      </svg>
      {/* Reflejo de luz sobre el vidrio, barra de refresco y tubo con esquinas redondeadas. */}
      <div className="sgt-filtro-pantalla__brillo" />
      <div className="sgt-filtro-pantalla__barra" />
      <div className="sgt-filtro-pantalla__tubo" />
    </div>
  );
}

/**
 * Fuerza del abombado de toda la página (0 = sin deformar). Es solo visual: un botón puede
 * verse unos píxeles corrido de donde recibe el clic, por eso se mantiene bajo (~12 px máx.).
 */
const ABOMBADO = 0.06;
/** Desplazamiento máximo que puede codificar el mapa, como fracción del recuadro. */
const ESCALA_ABOMBADO = 0.025;

/**
 * Mapa de desplazamiento del ojo de pescado (canal rojo = x, verde = y; 0.5 = sin mover).
 * Cada punto toma la imagen de un lugar más cercano al centro: el centro se agranda y las
 * orillas se comprimen. Se genera una vez en un canvas pequeño; el filtro lo estira.
 */
function crearMapaAbombado(): string {
  // Sin matchMedia (pruebas en jsdom) tampoco hay canvas: se omite para no llenar de avisos.
  if (typeof window.matchMedia !== "function") return "";
  const lado = 128;
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = lado;
  const ctx = lienzo.getContext("2d");
  if (!ctx) return ""; // Sin canvas (pruebas en jsdom): no hay deformación.
  const imagen = ctx.createImageData(lado, lado);
  for (let fila = 0; fila < lado; fila++) {
    for (let col = 0; col < lado; col++) {
      const x = (col / (lado - 1)) * 2 - 1;
      const y = (fila / (lado - 1)) * 2 - 1;
      // Cero en las cuatro orillas: el borde de la pantalla queda quieto y solo se abomba el
      // interior, como el vidrio de un CRT montado en su marco.
      const atenuacion = (1 - x * x) * (1 - y * y);
      // Desplazamiento hacia el centro, en fracción del recuadro (x/2 porque x va de -1 a 1).
      const dx = (-ABOMBADO * x * atenuacion) / 2;
      const dy = (-ABOMBADO * y * atenuacion) / 2;
      const i = (fila * lado + col) * 4;
      imagen.data[i] = Math.round((0.5 + dx / ESCALA_ABOMBADO) * 255);
      imagen.data[i + 1] = Math.round((0.5 + dy / ESCALA_ABOMBADO) * 255);
      imagen.data[i + 2] = 128;
      imagen.data[i + 3] = 255;
    }
  }
  ctx.putImageData(imagen, 0, 0);
  return lienzo.toDataURL();
}

/**
 * Filtro SVG que deforma toda la app como la pantalla abombada de un CRT. Unidades relativas
 * al contenedor (del tamaño de la ventana): el mapa lo ocupa entero y el desplazamiento se
 * mide en fracción de él.
 */
export function FiltroAbombado() {
  const mapa = useMemo(() => crearMapaAbombado(), []);
  return (
    <svg className="vc-svg-filtros" aria-hidden="true" focusable="false">
      <filter
        id="vc-abombado"
        x="0"
        y="0"
        width="1"
        height="1"
        primitiveUnits="objectBoundingBox"
        colorInterpolationFilters="sRGB"
      >
        <feImage
          href={mapa}
          x="0"
          y="0"
          width="1"
          height="1"
          preserveAspectRatio="none"
          result="mapa"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="mapa"
          scale={ESCALA_ABOMBADO}
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </svg>
  );
}
