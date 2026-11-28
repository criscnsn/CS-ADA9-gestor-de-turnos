import { useEffect } from "react";
import type { ReactNode } from "react";

export type SeccionCajero = "operacion" | "historial";

export interface CiudadanoColaExterior {
  id: string;
  spriteSrc: string;
}

export interface VentanillaLayoutProps {
  seccionActiva: SeccionCajero;
  onCambiarSeccion: (seccion: SeccionCajero) => void;
  colaExterior: ReadonlyArray<CiudadanoColaExterior>;
  totalHistorial: number;
  operando: boolean;
  editando?: boolean;
  onRegistrarTurno: () => void | Promise<void>;
  children: ReactNode;
}

/**
 * Marco escénico estilo cabina de *Papers, Please* para la Vista Cajero (`#09`),
 * adaptado a la paleta cálida oficial del proyecto (`App.css`) y con cursores
 * `Mano` (reposo) / `Mano_lapiz` (al ir a ejecutar una acción, ejecutarla o editar).
 */
export function VentanillaLayout({
  seccionActiva,
  onCambiarSeccion,
  colaExterior,
  totalHistorial,
  operando,
  editando = false,
  onRegistrarTurno,
  children,
}: VentanillaLayoutProps) {
  const clasesRaiz = [
    "sgt-cajero",
    operando ? "sgt-cajero--operando" : "",
    editando ? "sgt-cajero--editando" : "",
  ]
    .filter(Boolean)
    .join(" ");

  useEffect(() => {
    document.body.classList.add("sgt-modo-cajero");
    return () => {
      document.body.classList.remove("sgt-modo-cajero", "sgt-modo-cajero--activo");
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle("sgt-modo-cajero--activo", operando || editando);
  }, [operando, editando]);

  return (
    <section
      className={clasesRaiz}
      data-testid="vista-cajero-raiz"
      aria-labelledby="vista-cajero-titulo"
    >
      <header className="sgt-cajero__horizonte">
        <div className="sgt-cajero__placa">
          <p className="sgt-cajero__placa-sub">PUESTO DE CONTROL · SGT</p>
          <h1 id="vista-cajero-titulo" className="sgt-cajero__titulo">
            Vista Cajero
          </h1>
        </div>

        <div className="sgt-cajero__escena-exterior" aria-hidden="true">
          <div className="sgt-cajero__fila-exterior">
            {[...colaExterior.slice(0, 4)].reverse().map((persona) => (
              <img
                key={persona.id}
                src={persona.spriteSrc}
                alt=""
                width={52}
                height={52}
                className="sgt-cajero__pixel-img"
              />
            ))}
          </div>

          <svg
            width="256"
            height="98"
            viewBox="0 0 59 26"
            shapeRendering="crispEdges"
            className="sgt-cajero__edificio-svg"
          >
            <rect x="4" y="13" width="12" height="12" fill="#1f1d1a" />
            <rect x="5" y="14" width="10" height="11" fill="#e5dcc9" />
            <rect x="16" y="8" width="26" height="17" fill="#1f1d1a" />
            <rect x="17" y="9" width="24" height="16" fill="#f2ebdc" />
            <rect x="42" y="13" width="12" height="12" fill="#1f1d1a" />
            <rect x="43" y="14" width="10" height="11" fill="#e5dcc9" />
            <rect x="8" y="18" width="4" height="7" fill="#25221e" />
            <rect x="21" y="14" width="6" height="11" fill="#244b6e" />
            <rect x="31" y="14" width="6" height="11" fill="#2f5d3a" />
            <rect x="46" y="18" width="4" height="7" fill="#4a4640" />
            <rect x="28" y="1" width="1" height="7" fill="#1f1d1a" />
            <rect x="29" y="1" width="9" height="5" fill="#8c2d23" />
            <rect x="32" y="2" width="3" height="3" fill="#f2ebdc" />
          </svg>
        </div>

        <div className="sgt-cajero__barra-derecha">
          <button
            type="button"
            className="sgt-btn sgt-btn--primario sgt-cajero__btn-compacto"
            disabled={operando}
            onClick={() => {
              void onRegistrarTurno();
            }}
          >
            Registrar turno
          </button>

          <span
            className="sgt-cajero__badge-total"
            title="Total de turnos registrados"
            data-testid="metrica-total-historial"
          >
            {totalHistorial}
          </span>

          <div className="sgt-cajero__tabs" role="tablist" aria-label="Secciones de Vista Cajero">
            <button
              id="tab-cajero-operacion"
              type="button"
              role="tab"
              aria-selected={seccionActiva === "operacion"}
              aria-controls="panel-cajero-operacion"
              className={`sgt-cajero__tab ${seccionActiva === "operacion" ? "sgt-cajero__tab--activa" : ""}`}
              onClick={() => onCambiarSeccion("operacion")}
            >
              Mostrador
            </button>
            <button
              id="tab-cajero-historial"
              type="button"
              role="tab"
              aria-selected={seccionActiva === "historial"}
              aria-controls="panel-cajero-historial"
              className={`sgt-cajero__tab ${seccionActiva === "historial" ? "sgt-cajero__tab--activa" : ""}`}
              onClick={() => onCambiarSeccion("historial")}
            >
              Historial
            </button>
          </div>
        </div>
      </header>

      <div
        id={seccionActiva === "operacion" ? "panel-cajero-operacion" : "panel-cajero-historial"}
        role="tabpanel"
        aria-labelledby={
          seccionActiva === "operacion" ? "tab-cajero-operacion" : "tab-cajero-historial"
        }
        className="sgt-cajero__cuerpo"
      >
        {children}
      </div>
    </section>
  );
}
