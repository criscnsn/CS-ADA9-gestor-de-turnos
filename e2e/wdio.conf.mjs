import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAIZ_PROYECTO = path.resolve(__dirname, "..");

const HOST_TAURI_DRIVER = "127.0.0.1";
const PUERTO_TAURI_DRIVER = Number(process.env.TAURI_DRIVER_PORT ?? 4444);
const URL_VITE_DEFAULT = process.env.WDIO_BASE_URL ?? "http://127.0.0.1:1420";

function resolverBinarioTauri() {
  if (process.env.SGT_TAURI_BIN) {
    return path.resolve(RAIZ_PROYECTO, process.env.SGT_TAURI_BIN);
  }
  const ejecutable = process.platform === "win32" ? "gestor-de-turnos.exe" : "gestor-de-turnos";
  return path.resolve(RAIZ_PROYECTO, "src-tauri", "target", "debug", ejecutable);
}

function resolverBinarioTauriDriver() {
  if (process.env.TAURI_DRIVER_BIN) {
    return process.env.TAURI_DRIVER_BIN;
  }
  const ejecutable = process.platform === "win32" ? "tauri-driver.exe" : "tauri-driver";
  const enCargoHome = path.join(os.homedir(), ".cargo", "bin", ejecutable);
  return fs.existsSync(enCargoHome) ? enCargoHome : ejecutable;
}

function puertoAbierto(host, port, timeoutMs = 500) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const finalizar = (abierto) => {
      socket.destroy();
      resolve(abierto);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finalizar(true));
    socket.once("timeout", () => finalizar(false));
    socket.once("error", () => finalizar(false));
  });
}

async function esperarPuerto(host, port, timeoutMs = 15000, abortarSiFalla = () => null) {
  const inicio = Date.now();
  while (Date.now() - inicio < timeoutMs) {
    const motivoAborto = abortarSiFalla();
    if (motivoAborto) {
      throw new Error(motivoAborto);
    }
    if (await puertoAbierto(host, port)) {
      return;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Tiempo agotado esperando conexión en ${host}:${port} (${timeoutMs} ms).`);
}

function detenerProceso(proc) {
  if (!proc || proc.exitCode !== null || proc.killed) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      try {
        proc.kill("SIGKILL");
      } catch {
        // El proceso ya terminó.
      }
      resolve();
    }, 3000);

    proc.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });

    try {
      proc.kill();
    } catch {
      clearTimeout(timer);
      resolve();
    }
  });
}

/**
 * Construye la configuración de WebdriverIO para SGT:
 * - `modo: "tauri"` (por defecto): ejecuta contra el binario nativo de Tauri mediante `tauri-driver`
 *   (soportado en Linux con `WebKitWebDriver` / `xvfb-run` y en Windows con `msedgedriver`).
 * - `modo: "web"`: ejecuta contra Vite (`http://127.0.0.1:1420`) como entorno auxiliar de desarrollo
 *   local (p. ej. en macOS, donde `tauri-driver` no tiene soporte nativo).
 */
export function crearConfigWdio({ modo = process.env.WDIO_MODO ?? "tauri" } = {}) {
  const esModoWeb = modo === "web";
  const binarioTauri = resolverBinarioTauri();

  let tauriDriverProc = null;
  let dirDatosTemporal = null;
  let viteProc = null;

  const capabilities = esModoWeb
    ? [
        {
          maxInstances: 1,
          browserName: process.env.WDIO_BROWSER ?? "chrome",
          "goog:chromeOptions": {
            args: ["--headless=new", "--disable-gpu", "--window-size=1280,800"],
          },
        },
      ]
    : [
        {
          maxInstances: 1,
          "tauri:options": {
            application: binarioTauri,
          },
        },
      ];

  return {
    runner: "local",
    specs: ["./specs/**/*.e2e.mjs"],
    exclude: [],
    maxInstances: 1,
    ...(esModoWeb
      ? { baseUrl: URL_VITE_DEFAULT }
      : {
          hostname: HOST_TAURI_DRIVER,
          port: PUERTO_TAURI_DRIVER,
        }),
    capabilities,
    logLevel: process.env.WDIO_LOG_LEVEL ?? "warn",
    bail: 0,
    waitforTimeout: 10000,
    connectionRetryTimeout: 60000,
    connectionRetryCount: 2,
    framework: "mocha",
    reporters: ["spec"],
    mochaOpts: {
      ui: "bdd",
      timeout: 120000,
    },

    onPrepare: async () => {
      if (esModoWeb) {
        const url = new URL(URL_VITE_DEFAULT);
        const host = url.hostname;
        const port = Number(url.port || 80);
        const yaActivo = await puertoAbierto(host, port);
        if (!yaActivo) {
          // Vite se lanza con el mismo Node y no con `pnpm.cmd`: en Windows, Node 18.20+/20.12+
          // rechaza ejecutar .cmd sin shell (`spawn EINVAL`) y, con shell, matar el proceso
          // dejaría a Vite huérfano.
          const binVite = path.join(RAIZ_PROYECTO, "node_modules", "vite", "bin", "vite.js");
          let errorVite = null;
          viteProc = spawn(
            process.execPath,
            [binVite, "--host", host, "--port", String(port), "--strictPort"],
            {
              cwd: RAIZ_PROYECTO,
              stdio: ["ignore", "ignore", "pipe"],
            },
          );
          viteProc.stderr.on("data", (chunk) => {
            errorVite = (errorVite ?? "") + chunk.toString();
          });
          await esperarPuerto(host, port, 20000, () =>
            viteProc.exitCode !== null
              ? `Vite terminó inesperadamente (${viteProc.exitCode}): ${errorVite ?? ""}`
              : null,
          );
        }
        return;
      }

      if (process.platform === "darwin") {
        throw new Error(
          "tauri-driver no soporta macOS de forma nativa. Usa `pnpm test:e2e:web` para desarrollo local sobre Vite y valida el binario Tauri en Linux/Windows o GitHub Actions.",
        );
      }

      if (!fs.existsSync(binarioTauri)) {
        throw new Error(
          `No se encontró el binario compilado de Tauri en:\n  ${binarioTauri}\nEjecuta primero: pnpm test:e2e:build`,
        );
      }
    },

    beforeSession: async () => {
      if (esModoWeb) {
        return;
      }

      dirDatosTemporal = fs.mkdtempSync(path.join(os.tmpdir(), "sgt-e2e-data-"));
      const comandoDriver = resolverBinarioTauriDriver();
      let stderrDriver = "";

      // En Windows, `tauri-driver` busca `msedgedriver.exe` en el PATH; se puede indicar otra ruta.
      const argsDriver = ["--port", String(PUERTO_TAURI_DRIVER)];
      if (process.env.TAURI_NATIVE_DRIVER) {
        argsDriver.push("--native-driver", process.env.TAURI_NATIVE_DRIVER);
      }

      tauriDriverProc = spawn(comandoDriver, argsDriver, {
        cwd: RAIZ_PROYECTO,
        stdio: ["ignore", "ignore", "pipe"],
        env: {
          ...process.env,
          // La app abre sgt.db en SGT_DATA_DIR (ver `comandos.rs`). Es la única vía que aísla la
          // base en Windows, donde Tauri ignora APPDATA; XDG_DATA_HOME queda como respaldo en Linux.
          SGT_DATA_DIR: dirDatosTemporal,
          XDG_DATA_HOME: dirDatosTemporal,
          WEBKIT_DISABLE_DMABUF_RENDERER: process.env.WEBKIT_DISABLE_DMABUF_RENDERER ?? "1",
        },
      });

      let errorSpawn = null;
      tauriDriverProc.once("error", (err) => {
        errorSpawn = err;
      });
      tauriDriverProc.stderr.on("data", (chunk) => {
        stderrDriver += chunk.toString();
      });

      await esperarPuerto(HOST_TAURI_DRIVER, PUERTO_TAURI_DRIVER, 15000, () => {
        if (errorSpawn) {
          return `No se pudo iniciar '${comandoDriver}': ${errorSpawn.message}. Instálalo con: cargo install tauri-driver --locked`;
        }
        if (tauriDriverProc.exitCode !== null) {
          return `tauri-driver finalizó con código ${tauriDriverProc.exitCode}.\n${stderrDriver}`.trim();
        }
        return null;
      });
    },

    afterSession: async () => {
      await detenerProceso(tauriDriverProc);
      tauriDriverProc = null;

      if (dirDatosTemporal) {
        fs.rmSync(dirDatosTemporal, { recursive: true, force: true });
        dirDatosTemporal = null;
      }
    },

    onComplete: async () => {
      await detenerProceso(viteProc);
      viteProc = null;
    },
  };
}

export const config = crearConfigWdio();
