import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { ConfirmacionModal } from "../components/ConfirmacionModal";
import { EstadoBadge } from "../components/EstadoBadge";
import { animacionesPermitidas } from "../components/useTransicionPixeles";
import { useSgt } from "../state/sgtContext";
import type { Turno, Ventanilla } from "../types/sgt";
import {
  LUGARES_EN_FILA,
  SILLAS_MINIMAS,
  columnaEnFila,
  filaDeCarril,
  textoDelante,
  tipoUsuario,
} from "./salaEspera";

const CUERDAS = [
  { fila: 2, hueco: "der" },
  { fila: 4, hueco: "izq" },
  { fila: 6, hueco: "der" },
] as const;

/** Duración de cada fase de la pincelada (cubrir o descubrir): 420 ms por trazo + desfases. */
export const PINCELADA_MS = 600;

/**
 * Bandas diagonales curvas que se superponen hasta tapar la pantalla (viewBox 0–100): una
 * gris y tres de color, de abajo hacia arriba. Empiezan y terminan fuera de la vista.
 */
const TRAZOS = [
  "M -60 118 Q 45 82 160 62",
  "M -60 132 Q 50 92 160 42",
  "M -60 82 Q 50 42 160 -8",
  "M -60 34 Q 50 -6 160 -54",
];

/**
 * Transición de pincelada al cancelar: un trazo gris y uno de color barren la pantalla en
 * diagonal hasta taparla y luego se retiran. Los trazos nacen y mueren fuera de la vista
 * para que la punta redonda no se vea como un punto al inicio o al final.
 */
function Pincelada({ fase }: { fase: "cubrir" | "descubrir" }) {
  return (
    <svg
      className={`vc-pincelada vc-pincelada--${fase}`}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      data-testid="pincelada"
    >
      {TRAZOS.map((trazo, indice) => (
        <path
          key={indice}
          className={`vc-pincelada__trazo vc-pincelada__trazo--${indice + 1}`}
          d={trazo}
          pathLength={1}
        />
      ))}
    </svg>
  );
}

const esperar = (ms: number) => new Promise((resolver) => window.setTimeout(resolver, ms));

function Persona({ secuencia }: { secuencia: number }) {
  // Desfase por turno para que no leviten todos al mismo ritmo.
  const estilo = { "--vc-desfase": `${(secuencia % 7) * -0.37}s` } as CSSProperties;
  return (
    <span
      className={`vc-persona vc-persona--${tipoUsuario(secuencia)}`}
      style={estilo}
      aria-hidden="true"
    />
  );
}

/**
 * Desplazamiento con inercia: la rueda fija un objetivo y la página se desliza hacia él
 * frenando suave, como si patinara. Se desactiva con "reducir movimiento".
 */
function useDesplazamientoSuave() {
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    // La página se desplaza dentro de .sgt-app (el contenedor con el abombado), no la ventana.
    const contenedor = document.querySelector<HTMLElement>(".sgt-app");
    if (!contenedor) return;
    let objetivo = contenedor.scrollTop;
    let actual = contenedor.scrollTop;
    let cuadro = 0;

    const animar = () => {
      actual += (objetivo - actual) * 0.1;
      if (Math.abs(objetivo - actual) < 0.5) actual = objetivo;
      contenedor.scrollTop = actual;
      cuadro = actual === objetivo ? 0 : requestAnimationFrame(animar);
    };

    const alGirarRueda = (evento: WheelEvent) => {
      if (evento.ctrlKey) return; // Ctrl + rueda es zoom del navegador.
      evento.preventDefault();
      // Si se movió con teclado o la barra, se parte de la posición real.
      if (!cuadro) objetivo = actual = contenedor.scrollTop;
      const maximo = contenedor.scrollHeight - contenedor.clientHeight;
      const paso = evento.deltaMode === 1 ? evento.deltaY * 16 : evento.deltaY;
      objetivo = Math.max(0, Math.min(maximo, objetivo + paso));
      if (!cuadro) cuadro = requestAnimationFrame(animar);
    };

    window.addEventListener("wheel", alGirarRueda, { passive: false });
    return () => {
      window.removeEventListener("wheel", alGirarRueda);
      cancelAnimationFrame(cuadro);
    };
  }, []);
}

function Ticket({ turno, posicion, mio }: { turno: Turno; posicion: number; mio: boolean }) {
  return (
    <div className={mio ? "vc-ticket vc-ticket--mia" : "vc-ticket"}>
      <span className="vc-ticket__pos">
        {posicion}º{mio && <span className="vc-tu">TÚ</span>}
      </span>
      <span className="vc-ticket__id">{turno.id}</span>
      <EstadoBadge tipo="turno" estado={turno.estado} />
    </div>
  );
}

/** Cuerda entre postes: espejo de la conexión, tramos con postes intermedios y conexión. */
function Cuerda({ fila, hueco }: { fila: number; hueco: "der" | "izq" }) {
  return (
    <li
      className={`vc-cuerda vc-cuerda--hueco-${hueco}`}
      style={{ gridRow: fila }}
      aria-hidden="true"
    >
      <span className="vc-cuerda__extremo vc-cuerda__extremo--izq" />
      <span className="vc-cuerda__tramo" />
      <span className="vc-cuerda__poste" />
      <span className="vc-cuerda__tramo" />
      <span className="vc-cuerda__poste" />
      <span className="vc-cuerda__tramo" />
      <span className="vc-cuerda__extremo" />
    </li>
  );
}

function CajaVentanilla({ ventanilla, mia }: { ventanilla: Ventanilla; mia: boolean }) {
  const clases = [
    "vc-caja",
    !ventanilla.habilitada && "vc-caja--inhabilitada",
    mia && "vc-caja--mia",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={clases}>
      <div className="vc-caja__estado">
        <span className="vc-caja__id">{ventanilla.id}</span>
        <EstadoBadge tipo="ventanilla" ventanilla={ventanilla} />
      </div>
      <div
        className={`vc-caja__sprite vc-caja__sprite--${ventanilla.id.toLowerCase()}`}
        aria-hidden="true"
      />
      <p className="vc-caja__detalle">
        {!ventanilla.habilitada
          ? "No recibe turnos"
          : ventanilla.turnoActualId
            ? `Atendiendo: ${ventanilla.turnoActualId}`
            : "Sin turno en atención"}
        {mia && <span className="vc-tu">TÚ</span>}
      </p>
    </div>
  );
}

interface AcordeonTurnoProps {
  turno: Turno;
  expandido: boolean;
  delante: number;
  operando: boolean;
  onAlternar: (abierto: boolean) => void;
  onCancelar: () => void;
}

/**
 * Elemento de acordeón nativo (`<details>`/`<summary>`) para cada turno propio activo:
 * mantiene el detalle en el DOM para búsqueda en página y permite abrir varios a la vez.
 */
function AcordeonTurno({
  turno,
  expandido,
  delante,
  operando,
  onAlternar,
  onCancelar,
}: AcordeonTurnoProps) {
  const llamado = turno.estado === "EN_ATENCION";
  const clases = ["vc-panel", "vc-acordeon__item", llamado && "vc-llamado"]
    .filter(Boolean)
    .join(" ");

  return (
    <details
      className={clases}
      open={expandido}
      onToggle={(evento) => {
        const abierto = evento.currentTarget.open;
        if (abierto !== expandido) onAlternar(abierto);
      }}
    >
      <summary className="vc-acordeon__resumen">
        <span className="vc-acordeon__id">{turno.id}</span>
        <EstadoBadge tipo="turno" estado={turno.estado} className="vc-acordeon__badge" />
      </summary>
      <div className="vc-acordeon__cuerpo">
        {llamado ? (
          <>
            <p className="vc-turno__etiqueta">¡Es tu turno!</p>
            <p className="vc-lateral__delante">Pasa a la ventanilla</p>
            <p className="vc-llamado__ventanilla">{turno.ventanillaAsignada}</p>
          </>
        ) : (
          <>
            <p className="vc-lateral__delante">{textoDelante(delante)}</p>
            <p className="vc-vacio">Te avisaremos aquí en qué ventanilla te llaman.</p>
            <button
              type="button"
              className="sgt-btn sgt-btn--peligro"
              disabled={operando}
              onClick={onCancelar}
            >
              Cancelar
            </button>
          </>
        )}
      </div>
    </details>
  );
}

/**
 * Vista Cliente (`#10`): sala con ventanillas, fila con postes en zigzag, sillas
 * para los últimos y panel con el seguimiento de los turnos de esta ventana.
 */
export function TurnosPage() {
  const { estado, operando, registrarTurno, cancelarTurno } = useSgt();
  // Solo los IDs: el estado de cada turno siempre se lee del snapshot del backend.
  const [misTurnos, setMisTurnos] = useState<string[]>([]);
  // Estado explícito de apertura por turno; sin clave usa abierto solo para el primero activo.
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({});
  const [porCancelar, setPorCancelar] = useState<string | null>(null);
  const [pincelada, setPincelada] = useState<"cubrir" | "descubrir" | null>(null);
  useDesplazamientoSuave();

  if (!estado) return null;

  const fila = estado.filaEspera;
  const mios = misTurnos
    .map((id) => estado.historial.find((turno) => turno.id === id))
    .filter((turno): turno is Turno => turno !== undefined);
  const activos = mios.filter((t) => t.estado === "EN_ESPERA" || t.estado === "EN_ATENCION");
  const llamados = activos.filter((t) => t.estado === "EN_ATENCION");
  const ultimoTerminado = [...mios]
    .reverse()
    .find((t) => t.estado === "ATENDIDO" || t.estado === "CANCELADO");
  const enSillas = fila.slice(LUGARES_EN_FILA);
  const sillasLibres = Math.max(SILLAS_MINIMAS - enSillas.length, 0);

  const sacarTurno = async () => {
    const resultado = await registrarTurno();
    if (resultado.ok) {
      setMisTurnos((actuales) => [...actuales, resultado.data.id]);
    }
  };

  const alternarTurno = (id: string, abierto: boolean) => {
    setAbiertos((actuales) =>
      actuales[id] === abierto ? actuales : { ...actuales, [id]: abierto },
    );
  };

  // Se cancela de inmediato; la pincelada tapa la pantalla, se cierra el modal con todo
  // cubierto y al retirarse deja ver la vista ya actualizada.
  const confirmarCancelacion = async () => {
    if (!porCancelar) return;
    const cancelacion = cancelarTurno(porCancelar);
    if (!animacionesPermitidas()) {
      await cancelacion;
      setPorCancelar(null);
      return;
    }
    setPincelada("cubrir");
    await Promise.all([cancelacion, esperar(PINCELADA_MS)]);
    setPorCancelar(null);
    setPincelada("descubrir");
    await esperar(PINCELADA_MS);
    setPincelada(null);
  };

  return (
    <div className="vc-layout">
      <section className="vc-panel vc-escena" aria-labelledby="vista-cliente-titulo">
        <h1 id="vista-cliente-titulo" className="vc-titulo">
          Vista Cliente
        </h1>

        <div className="vc-ventanillas-escena" aria-label="Ventanillas">
          {estado.ventanillas.map((ventanilla) => (
            <CajaVentanilla
              key={ventanilla.id}
              ventanilla={ventanilla}
              mia={
                ventanilla.turnoActualId !== null && misTurnos.includes(ventanilla.turnoActualId)
              }
            />
          ))}
        </div>

        <ol className="vc-fila" aria-label="Fila de espera en orden de llegada">
          {fila.slice(0, LUGARES_EN_FILA).map((turno, indice) => (
            <li
              key={turno.id}
              className="vc-lugar"
              style={{ gridRow: filaDeCarril(indice), gridColumn: columnaEnFila(indice) }}
              aria-current={misTurnos.includes(turno.id) || undefined}
            >
              <Ticket turno={turno} posicion={indice + 1} mio={misTurnos.includes(turno.id)} />
              <Persona secuencia={turno.secuencia} />
            </li>
          ))}
          {CUERDAS.map((cuerda) => (
            <Cuerda key={cuerda.fila} fila={cuerda.fila} hueco={cuerda.hueco} />
          ))}
          <li className="vc-entrada" aria-hidden="true">
            ← Entrada
          </li>
        </ol>

        <h2 className="vc-subtitulo">Sillas · esperando lugar en la fila</h2>
        <ol className="vc-sillas" aria-label="Turnos sentados, después de la fila">
          {enSillas.map((turno, indice) => (
            <li
              key={turno.id}
              className="vc-asiento"
              aria-current={misTurnos.includes(turno.id) || undefined}
            >
              <Ticket
                turno={turno}
                posicion={LUGARES_EN_FILA + indice + 1}
                mio={misTurnos.includes(turno.id)}
              />
              <div className="vc-silla">
                <Persona secuencia={turno.secuencia} />
              </div>
            </li>
          ))}
          {Array.from({ length: sillasLibres }, (_, indice) => (
            <li key={`libre-${indice}`} className="vc-asiento vc-asiento--libre" aria-hidden="true">
              <div className="vc-silla" />
            </li>
          ))}
        </ol>
      </section>

      <aside className="vc-lateral" aria-labelledby="tu-turno-titulo">
        <h2 id="tu-turno-titulo" className="vc-titulo">
          Tu turno
        </h2>
        <p className="sgt-sr-only" aria-live="polite" aria-atomic="true">
          {llamados
            .map((t) => `¡Es tu turno! ${t.id}: pasa a la ventanilla ${t.ventanillaAsignada}.`)
            .join(" ")}
        </p>

        {activos.length === 0 ? (
          <div className="vc-panel">
            {ultimoTerminado && (
              <p className="vc-aviso" aria-live="polite" aria-atomic="true">
                <EstadoBadge tipo="turno" estado={ultimoTerminado.estado} />
                {ultimoTerminado.estado === "ATENDIDO"
                  ? `Tu turno ${ultimoTerminado.id} fue atendido en la ventanilla ${ultimoTerminado.ventanillaAsignada}.`
                  : `Tu turno ${ultimoTerminado.id} fue cancelado.`}
              </p>
            )}
            <p className="vc-lateral__delante">
              Hay <strong>{fila.length}</strong> {fila.length === 1 ? "persona" : "personas"}{" "}
              esperando.
            </p>
            <button
              type="button"
              className="sgt-btn sgt-btn--primario vc-lateral__principal"
              disabled={operando}
              onClick={() => void sacarTurno()}
            >
              Sacar turno
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              className="sgt-btn sgt-btn--secundario"
              disabled={operando}
              onClick={() => void sacarTurno()}
            >
              Sacar otro turno
            </button>
            <div className="vc-acordeon">
              {activos.map((turno, indice) => {
                const claveEstado = `${turno.id}:${turno.estado}`;
                return (
                  <AcordeonTurno
                    key={turno.id}
                    turno={turno}
                    expandido={
                      abiertos[claveEstado] ?? (indice === 0 || turno.estado === "EN_ATENCION")
                    }
                    delante={fila.findIndex((enFila) => enFila.id === turno.id)}
                    operando={operando}
                    onAlternar={(abierto) => alternarTurno(claveEstado, abierto)}
                    onCancelar={() => setPorCancelar(turno.id)}
                  />
                );
              })}
            </div>
          </>
        )}
      </aside>

      <ConfirmacionModal
        abierto={porCancelar !== null}
        titulo={`¿Cancelar el turno ${porCancelar ?? ""}?`}
        mensaje="Saldrás de la fila de espera y no podrás recuperar este lugar. El turno quedará como Cancelado en el historial."
        textoConfirmar="Sí, cancelar"
        textoCancelar="No, mantener turno"
        procesando={operando || pincelada !== null}
        onConfirmar={confirmarCancelacion}
        onCancelar={() => setPorCancelar(null)}
      />
      {pincelada && <Pincelada fase={pincelada} />}
    </div>
  );
}
