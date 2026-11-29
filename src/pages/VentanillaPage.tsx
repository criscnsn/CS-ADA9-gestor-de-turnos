import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import spriteUser1 from "../assets/sprites/user-1.png";
import spriteUser2 from "../assets/sprites/user-2.png";
import spriteUser3 from "../assets/sprites/user-3.png";
import spriteUser4 from "../assets/sprites/user-4.png";
import spriteSelloAprobado from "../assets/sprites/sello-aprobado.png";
import spriteSelloRechazado from "../assets/sprites/sello-rechazado.png";
import { ConfirmacionModal } from "../components/ConfirmacionModal";
import { EstadoBadge } from "../components/EstadoBadge";
import { animacionesPermitidas } from "../components/useTransicionPixeles";
import { VentanillaLayout } from "../layouts/VentanillaLayout";
import type { SeccionCajero } from "../layouts/VentanillaLayout";
import { useSgt } from "../state/sgtContext";
import type { EstadoTurno, Turno, Ventanilla, VentanillaId } from "../types/sgt";
import { fraseDeTurno } from "./conversaciones";
import { tipoUsuario } from "./salaEspera";
import type { TipoUsuario } from "./salaEspera";

/**
 * Decisión del cajero sobre el cliente en cabina. Los dos veredictos finalizan la atención
 * (EN_ATENCION → ATENDIDO): los requisitos no permiten cancelar un turno en atención
 * (RF-08, RN-07, CV-06), así que "No aprobado" solo cambia el sello.
 */
type Veredicto = "aprobado" | "rechazado";

/** Tiempo que el sello queda a la vista antes de finalizar (incluye su animación de 320 ms). */
export const SELLO_MS = 900;

const SELLOS: Record<Veredicto, { texto: string; sprite: string }> = {
  aprobado: { texto: "APROBADO", sprite: spriteSelloAprobado },
  rechazado: { texto: "NO APROBADO", sprite: spriteSelloRechazado },
};

type FiltroHistorial = "TODOS" | EstadoTurno;

const SPRITES_USUARIOS: Record<TipoUsuario, string> = {
  basico: spriteUser1,
  vaquero: spriteUser2,
  pintor: spriteUser3,
  mago: spriteUser4,
};

const FILTROS_HISTORIAL: ReadonlyArray<{ valor: FiltroHistorial; etiqueta: string }> = [
  { valor: "TODOS", etiqueta: "Todos" },
  { valor: "EN_ESPERA", etiqueta: "En espera" },
  { valor: "EN_ATENCION", etiqueta: "En atención" },
  { valor: "ATENDIDO", etiqueta: "Atendido" },
  { valor: "CANCELADO", etiqueta: "Cancelado" },
];

/**
 * Sprite del ciudadano según su secuencia, con la misma regla que la Vista Cliente
 * (`tipoUsuario`): así un turno es el mismo personaje en la sala, la cola y la cabina.
 */
function obtenerSpritePorSecuencia(secuencia: number): string {
  return SPRITES_USUARIOS[tipoUsuario(secuencia)];
}

/**
 * Formatea una marca ISO-8601 a la fecha y hora local del equipo (`DD/MM/YYYY HH:MM:SS`).
 */
function formatearMarcaTiempo(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) {
    return iso;
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  const dia = pad(fecha.getDate());
  const mes = pad(fecha.getMonth() + 1);
  const anio = fecha.getFullYear();
  const horas = pad(fecha.getHours());
  const minutos = pad(fecha.getMinutes());
  const segundos = pad(fecha.getSeconds());
  return `${dia}/${mes}/${anio} ${horas}:${minutos}:${segundos}`;
}

function formatearHoraCorta(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) {
    return iso;
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(fecha.getHours())}:${pad(fecha.getMinutes())}:${pad(fecha.getSeconds())}`;
}

function obtenerMotivoBloqueoInhabilitar(
  ventanilla: Ventanilla,
  ventanillasHabilitadas: number,
): string | null {
  if (!ventanilla.habilitada) {
    return null;
  }
  if (ventanilla.turnoActualId !== null) {
    return `No se puede inhabilitar ${ventanilla.id} mientras atiende el turno ${ventanilla.turnoActualId}.`;
  }
  if (ventanillasHabilitadas <= 1) {
    return "Restricción RF-13: debe permanecer al menos 1 ventanilla habilitada.";
  }
  return null;
}

/**
 * Interfaz operativa de la Vista Cajero (`#09`) con cabina estilo *Papers, Please*,
 * sprites de ciudadanos sincronizados con Vista Cliente y cursores personalizados.
 */
export function VentanillaPage() {
  const {
    estado,
    operando,
    asignarSiguiente,
    finalizarAtencion,
    cancelarTurno,
    cambiarEstadoVentanilla,
  } = useSgt();

  const [seccionActiva, setSeccionActiva] = useState<SeccionCajero>("operacion");
  const [ventanillaSeleccionadaId, setVentanillaSeleccionadaId] = useState<VentanillaId>("V01");
  const [turnoIdInput, setTurnoIdInput] = useState<string>("");
  const [editandoInput, setEditandoInput] = useState<boolean>(false);
  const [turnoPendienteCancelar, setTurnoPendienteCancelar] = useState<string | null>(null);
  const [filtroHistorial, setFiltroHistorial] = useState<FiltroHistorial>("TODOS");
  const [sello, setSello] = useState<{ veredicto: Veredicto; ventanillaId: VentanillaId } | null>(
    null,
  );

  const filaEspera = useMemo(
    () => [...(estado?.filaEspera ?? [])].sort((a, b) => a.secuencia - b.secuencia),
    [estado?.filaEspera],
  );
  const historialOrdenado = useMemo(
    () => [...(estado?.historial ?? [])].sort((a, b) => a.secuencia - b.secuencia),
    [estado?.historial],
  );

  const mapaTurnosPorId = useMemo(() => {
    const mapa = new Map<string, Turno>();
    for (const turno of historialOrdenado) {
      mapa.set(turno.id, turno);
    }
    return mapa;
  }, [historialOrdenado]);

  const ventanillasActivasCount = useMemo(
    () => (estado?.ventanillas ?? []).filter((v) => v.habilitada).length,
    [estado?.ventanillas],
  );

  const colaExterior = useMemo(
    () =>
      filaEspera.map((turno) => ({
        id: turno.id,
        spriteSrc: obtenerSpritePorSecuencia(turno.secuencia),
      })),
    [filaEspera],
  );

  const historialFiltrado = useMemo(() => {
    if (filtroHistorial === "TODOS") {
      return historialOrdenado;
    }
    return historialOrdenado.filter((t) => t.estado === filtroHistorial);
  }, [filtroHistorial, historialOrdenado]);

  if (!estado) {
    return (
      <section className="sgt-placeholder" aria-labelledby="vista-cajero-titulo">
        <h1 id="vista-cajero-titulo">Vista Cajero</h1>
        <p>Sin datos disponibles del sistema de turnos.</p>
      </section>
    );
  }

  const ventanillaActiva =
    estado.ventanillas.find((v) => v.id === ventanillaSeleccionadaId) ?? estado.ventanillas[0];
  const turnoEnCabina = ventanillaActiva.turnoActualId
    ? (mapaTurnosPorId.get(ventanillaActiva.turnoActualId) ?? null)
    : null;
  const selloEnCabina = sello?.ventanillaId === ventanillaActiva.id ? sello : null;

  // Cae el sello, se deja ver un momento y luego se finaliza la atención como con "Finalizar".
  const sellar = (veredicto: Veredicto) => {
    const ventanillaId = ventanillaActiva.id;
    setSello({ veredicto, ventanillaId });
    window.setTimeout(
      () => {
        void finalizarAtencion(ventanillaId).finally(() => setSello(null));
      },
      animacionesPermitidas() ? SELLO_MS : 0,
    );
  };

  const puedeAsignar =
    !operando &&
    ventanillaActiva.habilitada &&
    ventanillaActiva.turnoActualId === null &&
    filaEspera.length > 0;

  // Mientras cae un sello no se puede finalizar otra vez (ya hay una finalización en camino).
  const puedeFinalizar = !operando && sello === null && ventanillaActiva.turnoActualId !== null;

  const motivoBloqueoInhabilitar = obtenerMotivoBloqueoInhabilitar(
    ventanillaActiva,
    ventanillasActivasCount,
  );
  const puedeCambiarHabilitacion = ventanillaActiva.habilitada
    ? !operando && motivoBloqueoInhabilitar === null
    : !operando;

  const manejarSolicitudCancelacion = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const limpio = turnoIdInput.trim();
    if (!limpio || operando) {
      return;
    }
    setTurnoPendienteCancelar(limpio);
  };

  const confirmarCancelacion = async () => {
    if (!turnoPendienteCancelar) {
      return;
    }
    const idObjetivo = turnoPendienteCancelar;
    const resultado = await cancelarTurno(idObjetivo);
    setTurnoPendienteCancelar(null);
    if (resultado.ok) {
      setTurnoIdInput("");
    }
  };

  return (
    <VentanillaLayout
      seccionActiva={seccionActiva}
      onCambiarSeccion={setSeccionActiva}
      colaExterior={colaExterior}
      totalHistorial={historialOrdenado.length}
      operando={operando}
      editando={editandoInput || turnoPendienteCancelar !== null}
    >
      {seccionActiva === "operacion" ? (
        <div className="sgt-cajero__mostrador-grid">
          {/* COLUMNA IZQUIERDA: Tablón de fila FIFO + Cancelación por ID */}
          <aside className="sgt-cajero__tablon-izq" aria-labelledby="cola-fifo-titulo">
            <div className="sgt-cajero__cola-bloque">
              <div className="sgt-cajero__cola-encabezado">
                <h2 id="cola-fifo-titulo" className="sgt-cajero__subtitulo-bloque">
                  Fila FIFO ({filaEspera.length})
                </h2>
                <span className="sgt-cajero__etiqueta-oscura">ORDEN LLEGADA</span>
              </div>

              {filaEspera.length === 0 ? (
                <p className="sgt-cajero__vacio" data-testid="cola-fifo-vacia">
                  No hay turnos en espera actualmente.
                </p>
              ) : (
                <ol className="sgt-cajero__lista-fifo" data-testid="lista-fila-fifo">
                  {filaEspera.map((turno, indice) => (
                    <li key={turno.id} className="sgt-cajero__boleto-fifo">
                      <div className="sgt-cajero__boleto-izq">
                        <span className="sgt-cajero__posicion">
                          {String(indice + 1).padStart(2, "0")}
                        </span>
                        <img
                          src={obtenerSpritePorSecuencia(turno.secuencia)}
                          alt=""
                          width={58}
                          height={58}
                          className="sgt-cajero__pixel-img"
                        />
                        <div>
                          <strong className="sgt-cajero__turno-id">{turno.id}</strong>
                          <div className="sgt-cajero__fecha">
                            Sec. {turno.secuencia} ·{" "}
                            <time dateTime={turno.fechaHoraRegistro}>
                              {formatearMarcaTiempo(turno.fechaHoraRegistro)}
                            </time>
                          </div>
                        </div>
                      </div>

                      <div className="sgt-cajero__boleto-der">
                        <EstadoBadge tipo="turno" estado={turno.estado} />
                        <button
                          type="button"
                          className="sgt-btn sgt-btn--texto"
                          disabled={operando}
                          onClick={() => setTurnoIdInput(turno.id)}
                          aria-label={`Cargar ${turno.id} para cancelar`}
                        >
                          Usar ID
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {/* Formulario de cancelación por ID al pie de la cola */}
            <form
              className="sgt-cajero__cancelacion"
              onSubmit={manejarSolicitudCancelacion}
              aria-labelledby="cancelacion-turno-titulo"
            >
              <h3 id="cancelacion-turno-titulo" className="sgt-cajero__subseccion-titulo">
                Cancelación por ID
              </h3>
              <div className="sgt-cajero__cancelacion-fila">
                <label htmlFor="input-cancelar-turno-id" className="sgt-sr-only">
                  ID del turno a cancelar
                </label>
                <input
                  id="input-cancelar-turno-id"
                  type="text"
                  className="sgt-cajero__input"
                  placeholder="Ej. T-0001"
                  value={turnoIdInput}
                  disabled={operando}
                  onFocus={() => setEditandoInput(true)}
                  onBlur={() => setEditandoInput(false)}
                  onChange={(e) => setTurnoIdInput(e.target.value)}
                />
                <button
                  type="submit"
                  className="sgt-btn sgt-btn--peligro"
                  disabled={operando || turnoIdInput.trim().length === 0}
                >
                  Cancelar
                </button>
              </div>
            </form>
          </aside>

          {/* COLUMNA DERECHA AMPLIA: Ventanilla con barrotes + Casetas V01–V03 + Sellos */}
          <div className="sgt-cajero__zona-mesa">
            {/* 1. Unidad de ventanilla con cristal/barrotes + expediente abierto */}
            <section
              className="sgt-cajero__unidad-ventanilla"
              aria-labelledby="cabina-activa-titulo"
              data-testid="cabina-atencion-activa"
            >
              <div
                className={`sgt-cajero__cristal ${
                  !ventanillaActiva.habilitada ? "sgt-cajero__cristal--cerrado" : ""
                }`}
              >
                {ventanillaActiva.turnoActualId ? (
                  <img
                    src={obtenerSpritePorSecuencia(turnoEnCabina?.secuencia ?? 1)}
                    alt={`Cliente del turno ${ventanillaActiva.turnoActualId}`}
                    width={160}
                    height={160}
                    className="sgt-cajero__pixel-img sgt-cajero__sprite-cabina"
                  />
                ) : (
                  <span className="sgt-cajero__cristal-leyenda">
                    {ventanillaActiva.habilitada ? "SIN CLIENTE" : "CLAUSURADA"}
                  </span>
                )}

                {/* Marco, barrotes verticales, intercomunicador y repisa */}
                <svg
                  viewBox="0 0 63 59"
                  shapeRendering="crispEdges"
                  className="sgt-cajero__reja-svg"
                  aria-hidden="true"
                >
                  <rect x="0" y="0" width="63" height="4" fill="#25221e" />
                  <rect x="11" y="4" width="2" height="47" fill="#25221e" opacity="0.55" />
                  <rect x="50" y="4" width="2" height="47" fill="#25221e" opacity="0.55" />
                  <rect x="26" y="39" width="11" height="8" fill="#cfc4af" />
                  <rect x="25" y="38" width="13" height="1" fill="#1f1d1a" />
                  <rect x="25" y="47" width="13" height="1" fill="#1f1d1a" />
                  <rect x="25" y="39" width="1" height="8" fill="#1f1d1a" />
                  <rect x="37" y="39" width="1" height="8" fill="#1f1d1a" />
                  <rect x="28" y="41" width="7" height="1" fill="#1f1d1a" />
                  <rect x="28" y="43" width="7" height="1" fill="#1f1d1a" />
                  <rect x="28" y="45" width="7" height="1" fill="#1f1d1a" />
                  <rect x="0" y="51" width="63" height="2" fill="#1f1d1a" />
                  <rect x="0" y="53" width="63" height="6" fill="#9e8c72" />
                </svg>
              </div>

              <div className="sgt-cajero__expediente" data-testid="expediente-turno-actual">
                <div className="sgt-cajero__expediente-top">
                  <h2 id="cabina-activa-titulo" className="sgt-cajero__cabina-titulo">
                    CABINA ACTIVA: {ventanillaActiva.id}
                  </h2>
                  <EstadoBadge tipo="ventanilla" ventanilla={ventanillaActiva} />
                </div>

                <div className="sgt-cajero__expediente-centro">
                  <div>
                    <p className="sgt-cajero__expediente-etiqueta">Turno en atención</p>
                    <p className="sgt-cajero__expediente-id">
                      {ventanillaActiva.turnoActualId
                        ? ventanillaActiva.turnoActualId
                        : ventanillaActiva.habilitada
                          ? "DESPEJADO"
                          : "CLAUSURADA"}
                    </p>
                  </div>

                  {turnoEnCabina && (
                    <div className="sgt-cajero__sello-aduana">
                      <div>SEC #{String(turnoEnCabina.secuencia).padStart(2, "0")}</div>
                      <time dateTime={turnoEnCabina.fechaHoraRegistro}>
                        {formatearHoraCorta(turnoEnCabina.fechaHoraRegistro)}
                      </time>
                    </div>
                  )}
                </div>

                {turnoEnCabina && (
                  <blockquote className="sgt-cajero__dialogo" data-testid="dialogo-cliente">
                    <p className="sgt-cajero__dialogo-quien">{turnoEnCabina.id} dice:</p>
                    <p className="sgt-cajero__dialogo-frase">
                      “{fraseDeTurno(turnoEnCabina.secuencia)}”
                    </p>
                  </blockquote>
                )}

                <div className="sgt-cajero__veredicto" role="group" aria-label="Veredicto">
                  <button
                    type="button"
                    className="sgt-btn sgt-btn--primario sgt-cajero__btn-veredicto"
                    disabled={!puedeFinalizar}
                    onClick={() => sellar("aprobado")}
                  >
                    <img src={spriteSelloAprobado} alt="" width={25} height={25} />
                    Aprobado
                  </button>
                  <button
                    type="button"
                    className="sgt-btn sgt-btn--peligro sgt-cajero__btn-veredicto"
                    disabled={!puedeFinalizar}
                    onClick={() => sellar("rechazado")}
                  >
                    <img src={spriteSelloRechazado} alt="" width={25} height={25} />
                    No aprobado
                  </button>
                </div>

                <p className="sgt-cajero__expediente-pie">
                  {ventanillaActiva.turnoActualId
                    ? `Atendiendo a ${ventanillaActiva.turnoActualId} en ventanilla ${ventanillaActiva.id}.`
                    : ventanillaActiva.habilitada
                      ? filaEspera.length > 0
                        ? `Siguiente en cola FIFO: ${filaEspera[0].id} (Sec. #${filaEspera[0].secuencia}).`
                        : "Sin turnos pendientes en la fila de espera."
                      : `Persiana cerrada en ${ventanillaActiva.id} (RF-13). Habilítala para recibir turnos.`}
                </p>

                {selloEnCabina && (
                  <div
                    className={`sgt-cajero__sello-veredicto sgt-cajero__sello-veredicto--${selloEnCabina.veredicto}`}
                    role="status"
                    data-testid="sello-veredicto"
                  >
                    <img
                      src={SELLOS[selloEnCabina.veredicto].sprite}
                      alt=""
                      width={50}
                      height={50}
                    />
                    {SELLOS[selloEnCabina.veredicto].texto}
                  </div>
                )}
              </div>
            </section>

            {/* 2. Selector de las 3 ventanillas V01, V02, V03 */}
            <section aria-label="Selector de ventanillas">
              <div className="sgt-cajero__ventanillas-grid">
                {estado.ventanillas.map((ventanilla) => {
                  const seleccionada = ventanilla.id === ventanillaActiva.id;
                  const turnoCaja = ventanilla.turnoActualId
                    ? (mapaTurnosPorId.get(ventanilla.turnoActualId) ?? null)
                    : null;
                  const clasesCaseta = [
                    "sgt-cajero__caseta",
                    !ventanilla.habilitada ? "sgt-cajero__caseta--cerrada" : "",
                    seleccionada ? "sgt-cajero__caseta--activa" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <button
                      key={ventanilla.id}
                      type="button"
                      data-testid={`selector-ventanilla-${ventanilla.id}`}
                      aria-pressed={seleccionada}
                      className={clasesCaseta}
                      onClick={() => setVentanillaSeleccionadaId(ventanilla.id)}
                    >
                      <div className="sgt-cajero__caseta-info">
                        <div className="sgt-cajero__caseta-top">
                          <strong className="sgt-cajero__caseta-id">{ventanilla.id}</strong>
                          <EstadoBadge tipo="ventanilla" ventanilla={ventanilla} />
                        </div>
                        <span className="sgt-cajero__caseta-detalle">
                          {ventanilla.turnoActualId
                            ? `Turno ${ventanilla.turnoActualId}`
                            : ventanilla.habilitada
                              ? "Disponible"
                              : "CERRADA"}
                        </span>
                      </div>

                      {ventanilla.turnoActualId ? (
                        <img
                          src={obtenerSpritePorSecuencia(turnoCaja?.secuencia ?? 1)}
                          alt=""
                          width={58}
                          height={58}
                          className="sgt-cajero__pixel-img"
                        />
                      ) : ventanilla.habilitada ? (
                        <img
                          src={spriteUser1}
                          alt=""
                          width={52}
                          height={52}
                          className="sgt-cajero__pixel-img sgt-cajero__sprite-tenue"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3. Barra de sellos de operación (RI-03, RF-13) */}
            <div className="sgt-cajero__controles" role="group" aria-label="Acciones de ventanilla">
              <button
                type="button"
                className="sgt-btn sgt-btn--primario"
                disabled={!puedeAsignar}
                onClick={() => {
                  void asignarSiguiente(ventanillaActiva.id);
                }}
              >
                Asignar siguiente
              </button>

              <button
                type="button"
                className="sgt-btn sgt-btn--secundario"
                disabled={!puedeFinalizar}
                onClick={() => {
                  void finalizarAtencion(ventanillaActiva.id);
                }}
              >
                Finalizar
              </button>

              <button
                type="button"
                className={`sgt-btn ${ventanillaActiva.habilitada ? "sgt-btn--peligro" : "sgt-btn--primario"}`}
                disabled={!puedeCambiarHabilitacion}
                onClick={() => {
                  void cambiarEstadoVentanilla(ventanillaActiva.id, !ventanillaActiva.habilitada);
                }}
              >
                {ventanillaActiva.habilitada ? "Inhabilitar" : "Habilitar"}
              </button>
            </div>

            {motivoBloqueoInhabilitar && (
              <p className="sgt-cajero__nota-rf13" data-testid="aviso-restriccion-rf13">
                {motivoBloqueoInhabilitar}
              </p>
            )}
          </div>
        </div>
      ) : (
        /* LIBRO OFICIAL DE HISTORIAL (RF-10, CV-10) */
        <div className="sgt-cajero__historial-wrapper">
          <section className="sgt-cajero__historial" aria-labelledby="historial-turnos-titulo">
            <div className="sgt-cajero__historial-barra">
              <div>
                <p className="sgt-cajero__sello">REGISTRO OFICIAL SGT · RF-10 / CV-10</p>
                <h2 id="historial-turnos-titulo" className="sgt-cajero__cabina-titulo">
                  Historial Completo de Turnos
                </h2>
              </div>

              <div
                className="sgt-cajero__filtros"
                role="group"
                aria-label="Filtrar historial por estado"
              >
                {FILTROS_HISTORIAL.map((filtro) => (
                  <button
                    key={filtro.valor}
                    type="button"
                    aria-pressed={filtroHistorial === filtro.valor}
                    className={`sgt-btn sgt-btn--texto ${
                      filtroHistorial === filtro.valor ? "sgt-cajero__filtro--activo" : ""
                    }`}
                    onClick={() => setFiltroHistorial(filtro.valor)}
                  >
                    {filtro.etiqueta}
                  </button>
                ))}
              </div>
            </div>

            {historialFiltrado.length === 0 ? (
              <p className="sgt-cajero__vacio" data-testid="historial-vacio">
                No existen turnos para el filtro seleccionado.
              </p>
            ) : (
              <div className="sgt-cajero__tabla-contenedor">
                <table className="sgt-cajero__tabla" data-testid="tabla-historial">
                  <thead>
                    <tr>
                      <th scope="col">Sec.</th>
                      <th scope="col">Turno</th>
                      <th scope="col">Fecha y hora</th>
                      <th scope="col">Estado</th>
                      <th scope="col">Ventanilla</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historialFiltrado.map((turno) => (
                      <tr key={turno.id} data-testid={`fila-historial-${turno.id}`}>
                        <td className="sgt-cajero__celda-mono">#{turno.secuencia}</td>
                        <td className="sgt-cajero__celda-mono">
                          <span className="sgt-cajero__celda-usuario">
                            <img
                              src={obtenerSpritePorSecuencia(turno.secuencia)}
                              alt=""
                              width={42}
                              height={42}
                              className="sgt-cajero__pixel-img"
                            />
                            <strong>{turno.id}</strong>
                          </span>
                        </td>
                        <td className="sgt-cajero__celda-mono">
                          <time dateTime={turno.fechaHoraRegistro}>
                            {formatearMarcaTiempo(turno.fechaHoraRegistro)}
                          </time>
                        </td>
                        <td>
                          <EstadoBadge tipo="turno" estado={turno.estado} />
                        </td>
                        <td className="sgt-cajero__celda-mono">
                          {turno.ventanillaAsignada ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      <ConfirmacionModal
        abierto={turnoPendienteCancelar !== null}
        titulo="Confirmar cancelación de turno"
        mensaje={`¿Confirmas cancelar el turno ${turnoPendienteCancelar ?? ""}? Solo los turnos en espera pueden cancelarse y esta acción quedará registrada en el historial.`}
        textoConfirmar="Confirmar cancelación"
        textoCancelar="Volver"
        procesando={operando}
        onConfirmar={confirmarCancelacion}
        onCancelar={() => setTurnoPendienteCancelar(null)}
      />
    </VentanillaLayout>
  );
}
