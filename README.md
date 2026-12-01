# Sistema de Gestión de Turnos (SGT)

Aplicación de escritorio multiplataforma para gestionar turnos de atención de trámites mediante una **cola única con disciplina FIFO** y **tres ventanillas operativas (`V01`, `V02`, `V03`)**, con estética inspirada en *Papers, Please*, persistencia local en **SQLite embebido** y funcionamiento **100 % offline**.

- **Repositorio:** `https://github.com/criscnsn/CS-ADA9-gestor-de-turnos`
- **Especificación base:** `ERS-SGT-001` v1.0 (ADA-09 · Construcción de Software · UADY)
- **Entorno y flujo de calidad:** ADA-08 (Equipo 7 — Ayuso Contreras Gael Antonio, Cauich Uicab Daniel Alejandro, Cen Santana Cristopher Israel, Gervacio de la Paz Diego)

---

## 1. Capacidades principales

- **Gestión de cola única FIFO (`RF-02`, `RF-03`, `RN-01`, `RN-02`):** registro de turnos con identificador único (`T-0001`, `T-0002`, ...) y secuencia monotónica persistente que nunca se reutiliza tras reiniciar (`CV-08`).
- **Tres ventanillas predefinidas (`RF-01`, `RF-04`–`RF-07`, `RN-03`–`RN-08`):** consulta de disponibilidad (`V01`, `V02`, `V03`), asignación inmediata del turno pendiente más antiguo (`Asignar siguiente`), finalización de atención (`Finalizar`) y rechazo controlado de operaciones inválidas.
- **Cancelación segura con confirmación explícita (`RF-08`, `RF-09`, `RNF-U04`):** solo sobre turnos `En espera`, exigiendo confirmación en modal antes de invocar el comando y conservando el registro en el historial (`CV-05`, `CV-06`).
- **Historial completo (`RF-10`, `CV-10`):** consulta de todos los turnos (`En espera`, `En atención`, `Atendido` y `Cancelado`) con distinción textual y visual (`RNF-U03`).
- **Habilitación/inhabilitación operativa de ventanillas (`RF-13`):** extensión controlada compatible con `ERS-SGT-001` que permite pausar ventanillas libres impidiendo inhabilitar una ventanilla ocupada o la última ventanilla activa.
- **Persistencia local offline y resiliencia (`RF-11`, `RD-01`–`RD-03`, `RNF-S03`):** SQLite embebido en modo WAL con transacciones atómicas (`BEGIN IMMEDIATE`) y detección segura de corrupción sin sobrescribir silenciosamente la base de datos (`CV-07`–`CV-09`).
- **Multiventana local sincronizada (`RI-01`–`RI-03`):** selector inicial para abrir una **Vista Cajero** (única) y una o más **Vistas Cliente** sincronizadas en tiempo real mediante el evento IPC `sgt://estado-actualizado`.

---

## 2. Stack tecnológico y estructura del repositorio

- **Backend y runtime nativo:** Rust (`edition = 2024`), Tauri v2 (`tauri`, `tauri-plugin-opener`), `rusqlite` (`bundled` SQLite `>= 3.54`), `serde` / `serde_json`, `chrono`.
- **Frontend:** React 19, TypeScript 6, Vite 8, `@tauri-apps/api`.
- **Pruebas y calidad:** `cargo test`, `cargo clippy`, `cargo fmt`, `cargo doc`, `cargo audit`, Vitest + Testing Library, ESLint, Prettier, `pnpm audit`, WebdriverIO + `tauri-driver` y GitHub Actions.

```text
.
├── .github/workflows/
│   ├── ci.yml                  # Pipeline CI: frontend, rust (Linux/Windows/macOS), e2e y security
│   └── cd.yml                  # Pipeline CD de compilación y empaquetado Tauri
├── docs/                       # Documentación técnica, contratos, pruebas y trazabilidad
├── e2e/                        # Pruebas E2E (WebdriverIO + tauri-driver y modo web Vite)
├── src/                        # Frontend React + TypeScript
│   ├── components/             # Componentes base accesibles (modal, badge, banner, selector, error BD)
│   ├── layouts/                # Layouts de Vista Cliente y Vista Cajero
│   ├── pages/                  # TurnosPage (Vista Cliente) y VentanillaPage (Vista Cajero + Historial)
│   ├── services/               # sgtClient, tauriSgtClient (IPC real), mockSgtClient y ventanaSync
│   ├── state/                  # SgtProvider, hook useSgt y mapeo tipado de errores
│   ├── styles/App.css          # Estilos de la aplicación
│   └── types/sgt.ts            # Tipos compartidos alineados con docs/contrato_base.md
└── src-tauri/                  # Backend Rust + Tauri v2
    ├── capabilities/           # Permisos mínimos de ventanas (main, cajero, cliente-*)
    ├── migrations/             # 001_initial.sql (esquema SQLite, índices, triggers y semillas)
    ├── src/
    │   ├── domain/             # Lógica pura FIFO, transiciones, consultas y RF-13 (sin UI ni BD)
    │   ├── models/             # Modelos serializables y AppError
    │   ├── comandos.rs         # Comandos IPC Tauri, coordinador Sgt y emisión de eventos
    │   ├── db.rs               # Inicialización idempotente SQLite y migraciones
    │   ├── repository.rs       # Repositorio transaccional y validación de corrupción RD-03
    │   └── windows.rs          # Gestión multiventana (abrir_ventana)
    └── tests/                  # 9 suites de integración (dominio, SQLite, resiliencia, benchmark, IPC)
```

---

## 3. Requisitos previos

### Herramientas comunes (todos los sistemas)

| Herramienta | Versión recomendada | Verificación |
| :--- | :--- | :--- |
| **Git** | `>= 2.40` | `git --version` |
| **Node.js** | `>= 22` *(CI usa `24`)* | `node -v` |
| **pnpm** | `12.x` *(habilitable con `corepack enable`)* | `pnpm -v` |
| **Rust / Cargo** | `stable` *(instala `rustfmt` y `clippy` vía [`src-tauri/rust-toolchain.toml`](./src-tauri/rust-toolchain.toml))* | `rustc --version && cargo --version` |

### Dependencias nativas por sistema operativo (Tauri v2)

- **Linux (Ubuntu / Debian):**
  ```bash
  sudo apt-get update
  sudo apt-get install -y \
    build-essential curl wget file libxdo-dev libssl-dev \
    libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev patchelf
  ```
  *(Para pruebas E2E nativas añade `xvfb` y `webkitgtk-webdriver` en Ubuntu 26.04+ o `webkit2gtk-driver` en Ubuntu 24.04).*
- **Linux (Fedora):**
  ```bash
  sudo dnf install -y \
    webkit2gtk4.1-devel openssl-devel curl wget file \
    libappindicator-gtk3-devel librsvg2-devel patchelf xorg-x11-server-Xvfb
  ```
- **Windows (10 / 11):**
  - Microsoft Visual Studio C++ Build Tools (carga de trabajo *Desarrollo para el escritorio con C++*).
  - Microsoft Edge WebView2 Runtime (incluido por defecto en Windows 11).
  - Para E2E nativas: `msedgedriver.exe` coincidente con la versión de WebView2 (ver [`docs/entorno_e2e.md`](./docs/entorno_e2e.md)).
- **macOS:**
  - Xcode Command Line Tools (`xcode-select --install`).

### Editor recomendado (ADA-08)

- **Visual Studio Code** con las extensiones declaradas en [`.vscode/extensions.json`](./.vscode/extensions.json):
  - `tauri-apps.tauri-vscode`
  - `rust-lang.rust-analyzer`
  - `dbaeumer.vscode-eslint`
  - `esbenp.prettier-vscode`

---

## 4. Instalación desde un clon limpio

```bash
git clone https://github.com/criscnsn/CS-ADA9-gestor-de-turnos.git
cd CS-ADA9-gestor-de-turnos
pnpm install --frozen-lockfile
```

> **Nota:** La primera compilación de Rust descargará las dependencias declaradas en `src-tauri/Cargo.lock` y compilará SQLite embebido (`rusqlite` con `features = ["bundled"]`), por lo que puede tardar unos minutos.

---

## 5. Ejecución de la aplicación

### 5.1 Modo desarrollo integrado (Tauri + SQLite real)

```bash
pnpm tauri dev
```

Al iniciar se abre la ventana selector (`main`), desde donde puedes abrir:
- **Vista Cajero** (ventana única para administrar `V01`–`V03`, fila FIFO, cancelaciones, `RF-13` e historial).
- **Vista Cliente** (una o varias ventanas sincronizadas en tiempo real para sacar turno y consultar la sala de espera).

### 5.2 Compilación de aplicación instalable / ejecución offline

Para generar el ejecutable y los instaladores nativos de producción (`release`):

```bash
pnpm tauri build
```

- **Windows:** `src-tauri/target/release/gestor-de-turnos.exe` e instaladores en `src-tauri/target/release/bundle/`.
- **macOS:** `src-tauri/target/release/bundle/macos/gestor-de-turnos.app` y `.dmg` en `src-tauri/target/release/bundle/dmg/` *(para generar solo la `.app`: `pnpm tauri build --bundles app`)*.
- **Linux:** binario en `src-tauri/target/release/gestor-de-turnos` y paquetes en `src-tauri/target/release/bundle/`.

Para compilar rápidamente el binario `debug` con el frontend embebido (usado en pruebas E2E y validación offline sin levantar Vite):

```bash
pnpm test:e2e:build
```

### 5.3 Modo solo frontend en navegador (sin backend Tauri)

```bash
pnpm dev
```

Levanta Vite en `http://localhost:1420` usando automáticamente el cliente mock en memoria (`src/services/mockSgtClient.ts`) para desarrollo o inspección rápida sin compilar Rust.

### 5.4 Ubicación de la base de datos SQLite y aislamiento (`SGT_DATA_DIR`)

De forma predeterminada la aplicación crea y abre `sgt.db` en el directorio local de datos de Tauri (`app_data_dir`, identificador `com.goods.gestor-de-turnos`):
- **Linux:** `~/.local/share/com.goods.gestor-de-turnos/sgt.db`
- **macOS:** `~/Library/Application Support/com.goods.gestor-de-turnos/sgt.db`
- **Windows:** `%APPDATA%\com.goods.gestor-de-turnos\sgt.db`

Para ejecutar con una base de datos temporal aislada sin tocar los datos existentes (por ejemplo, en pruebas manuales offline):

```bash
# macOS / Linux
SGT_DATA_DIR=/tmp/sgt_prueba ./src-tauri/target/debug/gestor-de-turnos
```

```powershell
# Windows (PowerShell)
$env:SGT_DATA_DIR = "$env:TEMP\sgt_prueba"
.\src-tauri\target\debug\gestor-de-turnos.exe
```

---

## 6. Pruebas automatizadas, linters y verificaciones de calidad

### 6.1 Frontend (ESLint, Prettier, Vitest y build)

```bash
pnpm lint            # Análisis estático ESLint (0 advertencias permitidas)
pnpm format:check    # Verificación de formato con Prettier
pnpm test            # Batería unitaria y de componentes con Vitest (15 archivos)
pnpm build           # Verificación de tipos TypeScript (tsc) + bundle de producción (Vite)
```

*(Para corregir formato automáticamente: `pnpm format`; para ejecutar Vitest en modo observador: `pnpm test:watch`).*

### 6.2 Backend Rust (rustfmt, Clippy, pruebas y documentación)

Desde la carpeta `src-tauri/` (o usando `--manifest-path src-tauri/Cargo.toml` desde la raíz):

```bash
cd src-tauri

cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test

# Suite extendida con inyección de fallos de persistencia (CV-09 / RD-02)
cargo clippy --all-targets --features test-fault-injection -- -D warnings
cargo test --features test-fault-injection

# Documentación Rust sin enlaces rotos ni advertencias
RUSTDOCFLAGS="-D warnings" cargo doc --no-deps
RUSTDOCFLAGS="-D warnings" cargo doc --no-deps --features test-fault-injection
```

*(En PowerShell reemplaza el prefijo de variable por `$env:RUSTDOCFLAGS="-D warnings"` antes de ejecutar `cargo doc`).*

### 6.3 Benchmark de rendimiento (`RNF-P01` — 200 turnos en SQLite)

Verifica que todas las operaciones sobre una base SQLite precargada con 200 turnos respondan en `≤ 2 s`:

```bash
cargo test --manifest-path src-tauri/Cargo.toml --test benchmark_200_turnos -- --nocapture
```

Ver metodología y resultados registrados en [`docs/benchmark_rendimiento.md`](./docs/benchmark_rendimiento.md).

### 6.4 Pruebas E2E con WebdriverIO y `tauri-driver`

Requisitos previos rápidos: instalar `tauri-driver` (`cargo install tauri-driver --locked`) y el WebDriver nativo del sistema operativo (`WebKitWebDriver` en Linux o `msedgedriver.exe` en Windows). Consulta los pasos detallados por sistema en [`docs/entorno_e2e.md`](./docs/entorno_e2e.md).

```bash
# 1. Compilar binario debug de Tauri con frontend embebido
pnpm test:e2e:build

# 2. Ejecutar suite E2E contra el binario nativo (Windows o Linux con sesión gráfica)
pnpm test:e2e

# En Linux headless / CI (sin servidor X activo)
xvfb-run -a pnpm test:e2e

# Alternativa local en macOS (limitación de WKWebView con tauri-driver: corre specs sobre Vite)
pnpm test:e2e:web
```

### 6.5 Auditoría de seguridad de dependencias

```bash
# Frontend (0 vulnerabilidades en producción; 0 high/critical en todo el árbol)
pnpm audit --prod
pnpm audit --audit-level=high

# Backend Rust (requiere cargo install cargo-audit; también corre automáticamente en CI)
cd src-tauri && cargo audit
```

Consulta el informe completo y la justificación de advertencias en [`docs/auditoria_seguridad.md`](./docs/auditoria_seguridad.md).

---

## 7. Integración y entrega continua (GitHub Actions)

El flujo [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) se ejecuta automáticamente en cada `push` y `pull_request` hacia `main` con cuatro jobs independientes:

1. **`frontend` (`ubuntu-latest`):** `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm build`.
2. **`rust` (`ubuntu-latest`, `windows-latest`, `macos-latest`):** `cargo fmt --check`, `cargo clippy` y `cargo test` (con y sin `--features test-fault-injection`) y `cargo doc --no-deps` con `RUSTDOCFLAGS="-D warnings"`.
3. **`e2e` (`ubuntu-latest`):** compila el binario nativo (`pnpm test:e2e:build`) y ejecuta WebdriverIO + `tauri-driver` + `WebKitWebDriver` bajo `xvfb-run -a`.
4. **`security` (`ubuntu-latest`):** ejecuta `pnpm audit --prod`, `pnpm audit --audit-level=high` y `cargo audit` contra RustSec.

---

## 8. Decisiones técnicas no evidentes (`RNF-M04`)

1. **Separación estricta entre dominio puro, persistencia e IPC (`RNF-M01`, `RNF-S01`):** todas las invariantes FIFO, transiciones de estado y reglas `RN-01`–`RN-10` / `RF-13` viven en `src-tauri/src/domain/` sin dependencia de Tauri ni SQLite. El coordinador `Sgt` (`src-tauri/src/comandos.rs`) aplica cada mutación sobre un borrador en memoria, ejecuta la transacción SQLite (`BEGIN IMMEDIATE ... COMMIT`) y **solo tras confirmar el commit** publica el nuevo estado en memoria y emite `sgt://estado-actualizado` (`RD-02`, `RF-12`).
2. **Protección física y lógica ante corrupción de base de datos (`RD-03`):** al abrir `sgt.db`, `src-tauri/src/repository.rs` valida cabeceras físicas del archivo y del WAL, `PRAGMA integrity_check`, `PRAGMA foreign_key_check`, migraciones y consistencia de negocio **sin crear sidecars huérfanos ni sobrescribir el archivo dañado**. Si detecta corrupción devuelve `BASE_DATOS_CORRUPTA` y el frontend muestra una pantalla dedicada bloqueando operaciones mutadoras.
3. **Variable `SGT_DATA_DIR` para aislamiento en pruebas y demostraciones:** en Windows, `app_data_dir()` de Tauri consulta `SHGetKnownFolderPath` e ignora sobrescrituras de `APPDATA`/`LOCALAPPDATA`. Definir `SGT_DATA_DIR` permite a WebdriverIO y a las pruebas offline usar un directorio limpio por sesión sin arriesgar la base de datos local del usuario.
4. **Cliente IPC dual (`tauriSgtClient` / `mockSgtClient`):** la interfaz `SgtClient` (`src/services/sgtClient.ts`) detecta automáticamente si corre dentro de Tauri o en navegador/Vitest, permitiendo ejecutar las 15 suites frontend y `pnpm test:e2e:web` sin acoplar el código de vistas al runtime nativo.
5. **Compatibilidad de extensiones con `ERS-SGT-001`:** `RF-13`, SQLite embebido y la arquitectura multiventana local se diseñaron como extensiones aditivas sobre una sola instancia local y las tres ventanillas fijas `V01`–`V03`, preservando el comportamiento exacto de `RF-01`–`RF-12` y `CV-01`–`CV-10`. El detalle formal se documenta en [`docs/extensiones_ers.md`](./docs/extensiones_ers.md).

---

## 9. Documentación del proyecto

| Documento | Descripción |
| :--- | :--- |
| [`docs/contrato_base.md`](./docs/contrato_base.md) | Contrato compartido IPC/JSON entre Rust y TypeScript (modelos, comandos, eventos y errores). |
| [`docs/esquema_bd.md`](./docs/esquema_bd.md) | Diseño relacional SQLite (`schema_migrations`, `secuencias`, `ventanillas`, `turnos`, índices y triggers). |
| [`docs/cliente_mock.md`](./docs/cliente_mock.md) | Uso y alcance del cliente mock en memoria para desarrollo frontend y Vitest. |
| [`docs/extensiones_ers.md`](./docs/extensiones_ers.md) | Justificación de `RF-13`, SQLite/rusqlite y multiventana, y compatibilidad con `RC-01`–`RC-07` y `CV-01`–`CV-10`. |
| [`docs/trazabilidad.md`](./docs/trazabilidad.md) | Matriz de trazabilidad completa (`RF`, `RN`, `RI`, `RD`, `RNF`, `RC`, `CV`) ↔ issues, PRs y pruebas. |
| [`docs/benchmark_rendimiento.md`](./docs/benchmark_rendimiento.md) | Evidencia y reproducción del benchmark `RNF-P01` con 200 turnos en SQLite. |
| [`docs/entorno_e2e.md`](./docs/entorno_e2e.md) | Guía completa de configuración y ejecución E2E con WebdriverIO y `tauri-driver` por SO. |
| [`docs/auditoria_seguridad.md`](./docs/auditoria_seguridad.md) | Reporte de auditoría `pnpm audit`, `cargo audit`, `RNF-S01`–`RNF-S04`, `cargo doc` y prueba offline. |
| [`docs/revision_final.md`](./docs/revision_final.md) | Revisión técnica final v1.0 (`RNF-M05`, `RC-06`), cierre de los 5 indicadores de ADA-08 y visto bueno del equipo. |
| [`docs/flujo_ramas_git.md`](./docs/flujo_ramas_git.md) | Convenciones de ramas, commits, PRs y uso de GitHub Projects. |
| [`docs/issues_backlog.md`](./docs/issues_backlog.md) | Backlog inicial y trazabilidad de desglose de tareas del proyecto. |
