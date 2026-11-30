# Entorno de Pruebas E2E (`WebdriverIO` + `tauri-driver`)

> **Trazabilidad:** `ADA-08` (pruebas E2E sobre rutas críticas de Tauri) · `RNF-U01` · `RNF-U04` · Sub-issues `#12-A` (GH `#34`) y `#12-B` (GH `#35`)

Este documento describe los requisitos previos por sistema operativo, la arquitectura del runner E2E y los comandos exactos para compilar y ejecutar las pruebas de extremo a extremo del **Sistema de Gestión de Turnos (SGT)**.

---

## 1. Arquitectura del entorno E2E

| Archivo | Propósito |
| :--- | :--- |
| `e2e/wdio.conf.mjs` | Configuración principal de `WebdriverIO` en modo nativo (`tauri-driver` en `127.0.0.1:4444`, binario debug de Tauri y directorio temporal aislado `sgt-e2e-data-*` por sesión). |
| `e2e/wdio.web.conf.mjs` | Configuración auxiliar en modo web contra `Vite` (`http://127.0.0.1:1420`) para desarrollo local en sistemas sin soporte nativo de `tauri-driver` (macOS). |
| `e2e/helpers/app.mjs` | Utilidades compartidas (`esperarAppLista`, `hacerClicSeguro`, `irAVistaCliente`, `irAVistaCajero`, `esperarSinTransicionPixeles`, `esperarSinPincelada`). |
| `e2e/specs/arranque.e2e.mjs` | Prueba de humo (*smoke test*) de `#12-A` que valida el arranque de la aplicación, ausencia de error crítico y disponibilidad del selector de vistas (*Vista Cliente* / *Vista Cajero*). |
| `e2e/specs/atencion-completa.e2e.mjs` | Flujo crítico 1 (`#12-B`): registrar turno en Vista Cliente → verificar cola FIFO en Vista Cajero → asignar a `V01` → finalizar atención → comprobar persistencia como `Atendido` en Historial. |
| `e2e/specs/cancelacion-confirmacion.e2e.mjs` | Flujo crítico 2 (`#12-B`): registrar `T-0001` y `T-0002` → rechazar modal de confirmación sin cancelar (`RNF-U04`) → confirmar cancelación de `T-0001` → verificar omisión en `Asignar siguiente` (`CV-05`) y registro `Cancelado` en Historial (`CV-10`). |
| `.github/workflows/ci.yml` | Job `e2e` sobre `ubuntu-latest` con `xvfb-run -a` + `webkit2gtk-driver` + `tauri-driver`. |

### Aislamiento de datos entre pruebas
Antes de cada sesión (`beforeSession`), `e2e/wdio.conf.mjs` crea un directorio temporal limpio (`os.tmpdir()/sgt-e2e-data-*`) y lo inyecta al proceso de `tauri-driver` mediante `XDG_DATA_HOME` / `APPDATA` / `LOCALAPPDATA`, eliminándolo en `afterSession`. Así cada suite parte de una base SQLite vacía sin alterar los datos locales del desarrollador.

> **Nota para selectores y aserciones en `#12-B`:** La hoja de estilos del SGT aplica `text-transform: uppercase` en títulos y botones. Por especificación W3C WebDriver, `element.getText()` devuelve el texto renderizado en mayúsculas (p. ej. `"SISTEMA DE GESTIÓN DE TURNOS (SGT)"`), mientras que los selectores XPath por texto (`$("button=Entrar como Cliente")`) comparan contra el nodo DOM original. Usa expresiones insensibles a mayúsculas (`/texto/i`) al validar `getText()`.

---

## 2. Requisitos previos por sistema operativo

### Comunes (todos los sistemas)
- **Node.js** `>= 22` y **pnpm** `12.x` (`pnpm install` en la raíz del repositorio).
- **Rust** `stable` (`cargo`, `rustc`).
- **`tauri-driver`** instalado globalmente con Cargo (para modo nativo Linux/Windows):
  ```bash
  cargo install tauri-driver --locked
  ```

### Linux (Ubuntu / Debian / Fedora)
`tauri-driver` delega en `WebKitWebDriver`:
- **Ubuntu / Debian:**
  ```bash
  sudo apt-get update
  sudo apt-get install -y webkit2gtk-driver xvfb
  ```
- **Fedora:**
  ```bash
  sudo dnf install -y webkit2gtk4.1-devel xorg-x11-server-Xvfb
  ```
  *(Verifica que `which WebKitWebDriver` devuelva `/usr/bin/WebKitWebDriver`).*

### Windows
`tauri-driver` delega en **Microsoft Edge WebDriver (`msedgedriver.exe`)**, cuya versión debe coincidir con la versión instalada de Microsoft Edge / WebView2:
1. Revisar la versión de Edge en `edge://settings/help`.
2. Descargar `msedgedriver.exe` correspondiente desde el portal oficial de Microsoft Edge WebDriver y asegurarse de que esté disponible en el `PATH`.

### macOS *(limitación oficial de `tauri-driver`)*
`WKWebView` en macOS no expone un controlador WebDriver de escritorio compatible con `tauri-driver`. Por ello:
- **Desarrollo local en macOS:** usar el modo auxiliar sobre Vite (`pnpm test:e2e:web`), que levanta automáticamente Vite en `127.0.0.1:1420` y ejecuta los specs en Chrome headless con el cliente mock.
- **Validación nativa obligatoria para cierre:** la ejecución contra el binario Tauri real + SQLite se certifica en Linux/Windows o automáticamente en el job `e2e` de **GitHub Actions (`ubuntu-latest`)**.

---

## 3. Comandos exactos de ejecución

### A. Compilar el binario debug de Tauri (requerido antes de correr E2E nativo o tras cambios de código)
Empaqueta el frontend (`dist/`) e incrusta los activos en `src-tauri/target/debug/gestor-de-turnos` (o `.exe`) sin generar instaladores:
```bash
pnpm test:e2e:build
```

### B. Ejecutar las pruebas E2E contra la aplicación Tauri real
- **En Linux con sesión gráfica activa o en Windows:**
  ```bash
  pnpm test:e2e
  ```
- **En Linux sin servidor gráfico (CI / terminal headless con Xvfb):**
  ```bash
  xvfb-run -a pnpm test:e2e
  ```

### C. Ejecutar en modo auxiliar sobre Vite (desarrollo local en macOS)
```bash
pnpm test:e2e:web
```

---

## 4. Variables de entorno opcionales

| Variable | Valor por defecto | Descripción |
| :--- | :--- | :--- |
| `SGT_TAURI_BIN` | `src-tauri/target/debug/gestor-de-turnos[.exe]` | Ruta personalizada al ejecutable compilado de Tauri. |
| `TAURI_DRIVER_BIN` | `~/.cargo/bin/tauri-driver` o `tauri-driver` | Ruta al ejecutable `tauri-driver`. |
| `TAURI_DRIVER_PORT` | `4444` | Puerto TCP local donde escucha `tauri-driver`. |
| `WDIO_LOG_LEVEL` | `warn` | Nivel de bitácora de WebdriverIO (`trace`, `debug`, `info`, `warn`, `error`). |
| `WDIO_BASE_URL` | `http://127.0.0.1:1420` | URL base utilizada únicamente cuando se corre `pnpm test:e2e:web`. |

---

## 5. Casos críticos automatizados y resultados (`#12-B` · GH `#35`)

### Ejecución individual por flujo
Además de correr toda la suite con `pnpm test:e2e`, se puede ejecutar un caso puntual:
```bash
pnpm test:e2e -- --spec ./specs/atencion-completa.e2e.mjs
pnpm test:e2e -- --spec ./specs/cancelacion-confirmacion.e2e.mjs
```

### Matriz de cobertura E2E y resultados verificados

Ejecución validada contra el binario nativo `src-tauri/target/debug/gestor-de-turnos` sobre Linux (`wry 0.57.2`, `tauri-driver v2.2.0`, `WebKitWebDriver` y SQLite transaccional real aislado por sesión):

| Suite (`e2e/specs/`) | Recorrido validado de extremo a extremo | Requisitos / Casos ERS | Resultado |
| :--- | :--- | :--- | :--- |
| `arranque.e2e.mjs` | Arranque nativo, cierre de pantalla de bienvenida, hidratación inicial desde SQLite sin error crítico y botones de entrada habilitados. | `ADA-08`, `RNF-U01` | `PASS` (`7.5s`) |
| `atencion-completa.e2e.mjs` | Vista Cliente (`Sacar turno` → `T-0001` en espera) → Vista Cajero (`Fila FIFO` → `Asignar siguiente` en `V01` → diálogo en cabina `Ocupado` → `Finalizar` → cabina `DESPEJADO` / `Libre`) → pestaña `Historial` (`T-0001` como `Atendido` en `V01`). | `RF-01`–`RF-07`, `RF-10`, `RNF-U01`, `CV-01`, `CV-04`, `CV-10` | `PASS` (`42.4s`) |
| `cancelacion-confirmacion.e2e.mjs` | Vista Cliente (`T-0001` y `T-0002` → `Cancelar` en `T-0001` → `No, mantener turno` conserva ambos turnos → `Cancelar` + `Sí, cancelar` retira `T-0001` y deja `T-0002` en 1.º lugar) → Vista Cajero (`Asignar siguiente` omite `T-0001` y toma `T-0002`) → `Historial` (`T-0001` `Cancelado` y `T-0002` `En atención`). | `RF-08`, `RN-09`, `RNF-U01`, `RNF-U04`, `CV-05`, `CV-10` | `PASS` (`1m 11.7s`) |

**Resumen de corrida completa:** `Spec Files: 3 passed, 3 total (100% completed)`.
