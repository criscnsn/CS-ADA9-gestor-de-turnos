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
| `.github/workflows/ci.yml` | Job `e2e` sobre `ubuntu-latest` con `xvfb-run -a` + `WebKitWebDriver` (`webkitgtk-webdriver` o `webkit2gtk-driver` según la versión de Ubuntu) + `tauri-driver`. |

### Aislamiento de datos entre pruebas
Antes de cada sesión (`beforeSession`), `e2e/wdio.conf.mjs` crea un directorio temporal limpio (`os.tmpdir()/sgt-e2e-data-*`) y lo pasa a la aplicación mediante la variable `SGT_DATA_DIR`, eliminándolo en `afterSession`. Así cada suite parte de una base SQLite vacía sin alterar los datos locales del desarrollador.

La aplicación abre `sgt.db` dentro de `SGT_DATA_DIR` si está definida y, si no, en `app_data_dir()` (`src-tauri/src/comandos.rs`). Se usa una variable propia porque en Windows Tauri resuelve `app_data_dir()` con `SHGetKnownFolderPath` e ignora `APPDATA`/`LOCALAPPDATA`: sin ella, las pruebas escribirían en la base real del desarrollador. En Linux también se fija `XDG_DATA_HOME` como respaldo.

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
  # Ubuntu 26.04+ (en 24.04 y anteriores el paquete se llama webkit2gtk-driver)
  sudo apt-get install -y webkitgtk-webdriver xvfb
  ```
- **Fedora:**
  ```bash
  sudo dnf install -y webkit2gtk4.1-devel xorg-x11-server-Xvfb
  ```
  *(Verifica que `which WebKitWebDriver` devuelva `/usr/bin/WebKitWebDriver`).*

### Windows
`tauri-driver` delega en **Microsoft Edge WebDriver (`msedgedriver.exe`)**, cuya versión debe coincidir con la versión instalada de Microsoft Edge / WebView2:
1. Revisar la versión de WebView2 en PowerShell:
   ```powershell
   (Get-ItemProperty "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}").pv
   ```
2. Descargar `msedgedriver.exe` de esa misma versión desde el portal oficial de Microsoft Edge WebDriver (`https://msedgedriver.microsoft.com/<versión>/edgedriver_win64.zip`).
3. Ponerlo en el `PATH` o indicar su ruta en `TAURI_NATIVE_DRIVER` (Git Bash):
   ```bash
   TAURI_NATIVE_DRIVER="C:/ruta/a/msedgedriver.exe" pnpm test:e2e
   ```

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
| `TAURI_NATIVE_DRIVER` | (busca en el `PATH`) | Ruta al WebDriver nativo que usa `tauri-driver` (`msedgedriver.exe` en Windows). |
| `SGT_DATA_DIR` | `app_data_dir()` | Carpeta donde la app abre `sgt.db`. La configuración E2E la fija sola en un directorio temporal por sesión; no hace falta definirla a mano. |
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

### Validación en Windows

Corrida contra el binario nativo `src-tauri/target/debug/gestor-de-turnos.exe` en Windows 11 (`tauri-driver` + `msedgedriver` 158.0.4370.45 = versión de WebView2), con la base aislada en `SGT_DATA_DIR`; la `sgt.db` real del usuario quedó sin cambios:

| Modo | Comando | Resultado |
| :--- | :--- | :--- |
| Nativo (Tauri + SQLite) | `TAURI_NATIVE_DRIVER="C:/ruta/msedgedriver.exe" pnpm test:e2e` | `3 passed` (arranque `4s`, atención completa `8.6s`, cancelación `10.5s`) |
| Web (Vite + mock, Chrome) | `pnpm test:e2e:web` | `3 passed` (arranque `4.4s`, atención completa `8.8s`, cancelación `10.4s`) |
