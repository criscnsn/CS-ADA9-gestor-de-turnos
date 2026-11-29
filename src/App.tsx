import { useEffect, useRef, useState } from "react";
import { ErrorBaseDatosView } from "./components/ErrorBaseDatosView";
import { FiltroAbombado, FiltroPantalla } from "./components/FiltroPantalla";
import { animacionesPermitidas, useTransicionPixeles } from "./components/useTransicionPixeles";
import { NotificacionBanner } from "./components/NotificacionBanner";
import { SelectorVista } from "./components/SelectorVista";
import { TurnosPage } from "./pages/TurnosPage";
import { VentanillaPage } from "./pages/VentanillaPage";
import type { SgtClient } from "./services/sgtClient";
import { resolverVistaDesdeUrl } from "./services/ventanaSync";
import { SgtProvider } from "./state/SgtProvider";
import { useSgt } from "./state/sgtContext";
import type { NotificacionSgt } from "./state/sgtErrors";
import type { TipoVista } from "./types/sgt";
import "./styles/App.css";
import sonidoClic from "./assets/click.mp3";
import musicaFondo from "./assets/musica.mp3";
import ambienteFondo from "./assets/ambiente.mp3";
import logoSgt from "./assets/logo-sgt.png";

/** Duración de la salida del aviso; debe coincidir con `sgt-aviso-salir` en `App.css`. */
export const SALIDA_AVISO_MS = 600;
/** Tiempo mínimo que se ve la pantalla de carga, aunque el estado cargue antes. */
export const INTRO_MINIMO_MS = 2600;
/** Duración del fundido de salida; debe coincidir con `.sgt-intro` en `App.css`. */
export const INTRO_SALIDA_MS = 900;
/** Volumen del sonido de clic (0 a 1). */
const VOLUMEN_CLIC = 0.6;
/**
 * Volúmenes de fondo (0 a 1). El ambiente ya viene ~8 dB más bajo que la canción, así que con
 * estos valores la canción queda bien por encima (~14 dB) y el ambiente apenas se percibe.
 */
const VOLUMEN_MUSICA = 0.2;
const VOLUMEN_AMBIENTE = 0.1;
/** Clave donde se recuerda si la música está silenciada (también sincroniza ventanas). */
const CLAVE_SILENCIO = "sgt-musica-silenciada";

function leerSilencio(): boolean {
  try {
    return localStorage.getItem(CLAVE_SILENCIO) === "1";
  } catch {
    return false; // Sin almacenamiento (modo privado o bloqueado): empieza con sonido.
  }
}

/**
 * Silencio de la música y el ambiente: se recuerda al recargar y se sincroniza entre
 * ventanas, porque solo una reproduce el fondo y el botón puede estar en otra.
 */
function useSilencioFondo() {
  const [silenciado, setSilenciado] = useState(leerSilencio);
  useEffect(() => {
    const alCambiarEnOtraVentana = (evento: StorageEvent) => {
      if (evento.key === CLAVE_SILENCIO) setSilenciado(evento.newValue === "1");
    };
    window.addEventListener("storage", alCambiarEnOtraVentana);
    return () => window.removeEventListener("storage", alCambiarEnOtraVentana);
  }, []);
  const alternar = () => {
    const nuevo = !silenciado;
    setSilenciado(nuevo);
    try {
      localStorage.setItem(CLAVE_SILENCIO, nuevo ? "1" : "0");
    } catch {
      // Sin almacenamiento: el silencio dura hasta recargar.
    }
  };
  return [silenciado, alternar] as const;
}

/**
 * Botón fijo abajo a la derecha que silencia o reactiva la música y el ambiente. Va dentro de
 * la zona con abombado para deformarse como el resto de la página.
 */
function BotonSonido({ silenciado, onAlternar }: { silenciado: boolean; onAlternar: () => void }) {
  return (
    <button
      type="button"
      className="sgt-boton-sonido"
      aria-label="Silenciar música"
      aria-pressed={silenciado}
      title={silenciado ? "Activar música" : "Silenciar música"}
      onClick={onAlternar}
    >
      <span
        className={`sgt-boton-sonido__icono sgt-boton-sonido__icono--${silenciado ? "silenciado" : "activo"}`}
        aria-hidden="true"
      />
    </button>
  );
}

/**
 * Canción y sonido de ambiente de fondo, ambos en bucle infinito y en una sola ventana a la
 * vez. Los navegadores bloquean el audio hasta que la persona interactúa, así que si no
 * puede arrancar solo, arranca con el primer clic o tecla.
 */
function useSonidoFondo(silenciado: boolean) {
  const pistasRef = useRef<HTMLAudioElement[]>([]);
  const silenciadoRef = useRef(silenciado);
  useEffect(() => {
    silenciadoRef.current = silenciado;
    for (const pista of pistasRef.current) pista.muted = silenciado;
  }, [silenciado]);

  useEffect(() => {
    // Sin matchMedia (pruebas en jsdom) no hay audio real que reproducir.
    if (typeof window.matchMedia !== "function") return;
    const pistas = [
      Object.assign(new Audio(musicaFondo), { loop: true, volume: VOLUMEN_MUSICA }),
      Object.assign(new Audio(ambienteFondo), { loop: true, volume: VOLUMEN_AMBIENTE }),
    ];
    for (const pista of pistas) pista.muted = silenciadoRef.current;
    pistasRef.current = pistas;
    const iniciar = () => {
      for (const pista of pistas) void pista.play()?.catch(() => {});
    };
    const quitarGesto = () => {
      window.removeEventListener("pointerdown", iniciarConGesto);
      window.removeEventListener("keydown", iniciarConGesto);
    };
    const iniciarConGesto = () => {
      iniciar();
      quitarGesto();
    };
    const arrancar = () => {
      iniciar();
      window.addEventListener("pointerdown", iniciarConGesto);
      window.addEventListener("keydown", iniciarConGesto);
    };

    // Solo una ventana reproduce el fondo (si no, con Cliente y Cajero abiertas se oye doble):
    // la que obtiene el candado suena; si se cierra, otra ventana lo toma y sigue sonando.
    const cancelar = new AbortController();
    let activo = true;
    let soltarCandado: (() => void) | undefined;
    if (navigator.locks) {
      navigator.locks
        .request("sgt-sonido-fondo", { signal: cancelar.signal }, () => {
          // Si el candado llega a un montaje que ya se desmontó (React en modo estricto monta,
          // desmonta y vuelve a montar), se suelta al instante: si sonara, quedaría una música
          // huérfana que el botón de silencio no puede controlar.
          if (!activo) return;
          arrancar();
          return new Promise<void>((resolver) => {
            soltarCandado = resolver;
          });
        })
        .catch(() => {}); // Se canceló al desmontar antes de obtener el candado.
    } else {
      arrancar();
    }

    return () => {
      activo = false;
      cancelar.abort();
      soltarCandado?.();
      quitarGesto();
      for (const pista of pistas) pista.pause();
      pistasRef.current = [];
    };
  }, []);
}

/**
 * Reproduce el sonido de clic con cada clic en la página. Se usa `pointerdown` para que
 * suene al presionar, sin esperar a soltar. Cada clic usa una copia del audio, así los
 * clics rápidos se superponen en vez de cortarse.
 */
function useSonidoClic() {
  useEffect(() => {
    const base = new Audio(sonidoClic);
    base.preload = "auto";
    const sonar = () => {
      const copia = base.cloneNode() as HTMLAudioElement;
      copia.volume = VOLUMEN_CLIC;
      // Si el navegador bloquea el audio, el clic sigue funcionando en silencio.
      void copia.play()?.catch(() => {});
    };
    window.addEventListener("pointerdown", sonar);
    return () => window.removeEventListener("pointerdown", sonar);
  }, []);
}

/**
 * Pantalla de carga al abrir la ventana: logo y bienvenida sobre negro. Se queda hasta que
 * el estado del sistema termina de cargar (y al menos `INTRO_MINIMO_MS`) y luego se desvanece
 * dejando ver la página. Solo sale al iniciar la aplicación (`alIniciar`), no en las ventanas
 * que se abren después con `?vista=…`. Sin animaciones ("reducir movimiento" o pruebas) no
 * se muestra.
 */
function PantallaCarga({ alIniciar }: { alIniciar: boolean }) {
  const { cargando } = useSgt();
  const [activa] = useState(() => alIniciar && animacionesPermitidas());
  const [minimoCumplido, setMinimoCumplido] = useState(false);
  const [terminada, setTerminada] = useState(false);
  const saliendo = minimoCumplido && !cargando;

  useEffect(() => {
    if (!activa) return;
    const espera = window.setTimeout(() => setMinimoCumplido(true), INTRO_MINIMO_MS);
    return () => window.clearTimeout(espera);
  }, [activa]);

  useEffect(() => {
    if (!saliendo) return;
    const fundido = window.setTimeout(() => setTerminada(true), INTRO_SALIDA_MS);
    return () => window.clearTimeout(fundido);
  }, [saliendo]);

  if (!activa || terminada) return null;
  return (
    <div
      className={saliendo ? "sgt-intro sgt-intro--saliendo" : "sgt-intro"}
      role="status"
      aria-label="Cargando SGT"
      data-testid="pantalla-carga"
    >
      <img className="sgt-intro__logo" src={logoSgt} alt="SGT" width={451} height={160} />
      <p className="sgt-intro__texto">Bienvenido a SGT</p>
    </div>
  );
}

export interface AppProps {
  /** Cliente inyectable para Tauri y pruebas. */
  client?: SgtClient;
  /** Query string o ruta inicial para resolver `?vista=cliente` / `?vista=cajero` en pruebas. */
  initialSearch?: string;
}

interface AppShellProps {
  initialSearch: string;
}

function AppShell({ initialSearch }: AppShellProps) {
  const {
    cargando,
    operando,
    notificacion,
    errorCritico,
    abrirVentana,
    recargarEstado,
    limpiarNotificacion,
  } = useSgt();

  const [vistaActiva, setVistaActiva] = useState<TipoVista | null>(() =>
    resolverVistaDesdeUrl(initialSearch),
  );
  const { capa: transicion, cambiar } = useTransicionPixeles();
  const cambiarVista = (vista: TipoVista | null) => cambiar(() => setVistaActiva(vista));

  // Al cerrar, el aviso se desliza hacia la izquierda y recién al terminar se limpia.
  const [avisoSaliendo, setAvisoSaliendo] = useState<NotificacionSgt | null>(null);
  const avisoActual = useRef(notificacion);
  useEffect(() => {
    avisoActual.current = notificacion;
  }, [notificacion]);

  const cerrarAviso = () => {
    if (!animacionesPermitidas()) {
      limpiarNotificacion();
      return;
    }
    const cerrando = notificacion;
    setAvisoSaliendo(cerrando);
    window.setTimeout(() => {
      // Si llegó otro aviso mientras este salía, el nuevo se queda.
      if (avisoActual.current === cerrando) limpiarNotificacion();
      setAvisoSaliendo(null);
    }, SALIDA_AVISO_MS);
  };
  const avisoEnSalida = notificacion !== null && notificacion === avisoSaliendo;

  if (errorCritico) {
    return (
      <main className="sgt-app">
        <ErrorBaseDatosView
          error={errorCritico}
          reintentando={operando}
          onReintentar={() => {
            void recargarEstado();
          }}
        />
      </main>
    );
  }

  return (
    <div className="sgt-app">
      {vistaActiva && (
        <header className="sgt-topbar">
          <div className="sgt-topbar__marca">
            <strong>SGT</strong>
            <span>{vistaActiva === "cliente" ? "Vista Cliente" : "Vista Cajero"}</span>
          </div>
          <nav className="sgt-topbar__acciones" aria-label="Navegación de vistas">
            <button
              type="button"
              className="sgt-btn sgt-btn--secundario"
              onClick={() => cambiarVista(null)}
            >
              Cambiar vista
            </button>
            <button
              type="button"
              className="sgt-btn sgt-btn--secundario"
              disabled={operando}
              onClick={() => {
                void abrirVentana(vistaActiva === "cliente" ? "cajero" : "cliente");
              }}
            >
              {vistaActiva === "cliente" ? "Abrir ventana Cajero" : "Abrir ventana Cliente"}
            </button>
          </nav>
        </header>
      )}

      {/* La envoltura (display: contents) anima el banner sin tocar su componente. */}
      <div className={avisoEnSalida ? "sgt-aviso sgt-aviso--saliendo" : "sgt-aviso"}>
        <NotificacionBanner notificacion={notificacion} onCerrar={cerrarAviso} />
      </div>

      <main className="sgt-contenido">
        {cargando ? (
          <p className="sgt-cargando" role="status">
            Cargando estado del sistema...
          </p>
        ) : vistaActiva === null ? (
          <SelectorVista
            operando={operando}
            onSeleccionarVista={cambiarVista}
            onAbrirVentana={async (vista) => {
              await abrirVentana(vista);
            }}
          />
        ) : vistaActiva === "cliente" ? (
          <TurnosPage />
        ) : (
          <VentanillaPage />
        )}
      </main>
      {transicion}
    </div>
  );
}

export function App({ client, initialSearch }: AppProps = {}) {
  const search = initialSearch ?? (typeof window !== "undefined" ? window.location.search : "");
  const [silenciado, alternarSilencio] = useSilencioFondo();
  useSonidoClic();
  useSonidoFondo(silenciado);

  return (
    <SgtProvider client={client}>
      <FiltroAbombado />
      {/* El exterior lleva el abombado y no se desplaza; .sgt-app se desplaza adentro. Así el
          modal y las transiciones (fixed) quedan fijos respecto a la ventana. */}
      <div className="sgt-pantalla">
        <AppShell initialSearch={search} />
        <BotonSonido silenciado={silenciado} onAlternar={alternarSilencio} />
        {/* Las ventanas extra abren con ?vista=…; la principal arranca sin vista. */}
        <PantallaCarga alIniciar={resolverVistaDesdeUrl(search) === null} />
      </div>
      <FiltroPantalla />
    </SgtProvider>
  );
}

export default App;
