# Auditoría de Seguridad y Calidad Integral (Issue #13 · GH #36)

> **Rama:** `feature/13-auditoria-seguridad` · **Commit base auditado:** `5787d0f` (`main`)
> **Trazabilidad:** ADA-08 (`cargo audit`, `pnpm audit`, `cargo doc`) · ADA-09 (`RNF-S01`, `RNF-S02`, `RNF-S03`, `RNF-S04`, `RD-01`)

---

## 1. Auditoría de Dependencias Frontend (`pnpm audit`)

### Comandos ejecutados
```sh
pnpm audit --prod
pnpm audit --audit-level=high
pnpm audit
```

### Resultados
* **`pnpm audit --prod`:** **`No known vulnerabilities found`** (0 vulnerabilidades en dependencias de producción empaquetadas en la aplicación).
* **`pnpm audit --audit-level=high`:** **0 vulnerabilidades `high` o `critical`** en todo el árbol.
* **`pnpm audit` (incluyendo `devDependencies`):** **1 vulnerabilidad `moderate`**:
  * **Aviso:** `GHSA-g3hv-75wg-m249` (`minimatch >=7.0.0 <11.0.1`, *potential denial of service via globparts amplification*, parcheada en `>=11.0.1`).
  * **Origen:** Dependencias transitivas de desarrollo de las pruebas E2E (`@wdio/mocha-framework` → `mocha` → `glob`/`minimatch` y `@wdio/local-runner` → `webdriverio` → `archiver`/`readdir-glob`). `eslint` ya resuelve `minimatch@11.0.9`.
  * **Evaluación y justificación:** **Riesgo no explotable en el SGT.** El paquete solo se utiliza en tiempo de pruebas E2E locales/CI, **no forma parte del bundle de producción** de Vite/Tauri y nunca evalúa patrones *glob* provenientes de entradas de usuario. Forzar un *override* mayor (`10 → 11`) sobre `mocha`/`webdriverio` introduce riesgo de incompatibilidad en las pruebas E2E sin beneficio en producción; se monitorea automáticamente en CI mediante `pnpm audit --prod` y `pnpm audit --audit-level=high`.

---

## 2. Auditoría de Dependencias Rust (`cargo audit`)

* Se integró el job **`security`** en [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) ejecutando **`cargo audit`** contra `src-tauri/Cargo.lock` usando la base de datos oficial **RustSec Advisory Database** (mediante `taiki-e/install-action@v2`, sin instalar binarios pesados en las máquinas locales del equipo).
* **Reproducción local opcional:**
  ```sh
  cargo install cargo-audit
  cd src-tauri
  cargo audit
  ```
* **Verificación en CI:** Se adjunta la evidencia de la ejecución en verde del job `security` en el Pull Request correspondiente.

---

## 3. Verificación sin Secretos ni Rutas Privadas (`RNF-S02`)

### Controles ejecutados
1. **Búsqueda en archivos rastreados (`HEAD`):** escaneo de patrones de claves API, tokens (`ghp_`, `github_pat_`, `AIza`, `sk-`, `AKIA`), llaves privadas (`BEGIN ... PRIVATE KEY`) y rutas locales personales (`/Users/`, `/home/`, `C:\Users\`).
   * **Resultado:** **0 coincidencias en `HEAD`**.
2. **Revisión de archivos sensibles rastreados (`git ls-files`):** verificación de ausencia de `.env`, `.pem`, `.key`, `.db`, `.sqlite` o credenciales.
   * **Resultado:** **0 archivos sensibles rastreados**.
3. **Búsqueda por palabras clave (`api_key`, `secret`, `password`, `token`) en `src/`, `src-tauri/src/`, `docs/` y `.github/`:**
   * **Resultado:** Solo coincidencias benignas en la documentación del backlog (`docs/issues_backlog.md`) y diálogos ficticios de personajes en `src/pages/conversaciones.txt`.
4. **Revisión de historial Git:** Sin credenciales ni secretos en commits históricos. *(Únicamente existió una referencia de enlace local en `docs/issues_backlog.md` en el commit inicial `910e61f`, ya corregida a ruta relativa en `53489df`).*

---

## 4. Validación de Negocio, Entradas Seguras y Privilegio Mínimo (`RNF-S01`, `RNF-S04`)

* **Validación en lógica de dominio (`RNF-S01`):** Todas las reglas `RN-01`–`RN-10` y `RF-13` se aplican en `src-tauri/src/domain/` (`mod.rs`, `registro.rs`, `consultas.rs`, `transiciones.rs`, `ventanillas.rs`) independientemente de los controles visuales del frontend, verificadas por `cargo test`.
* **Manejo seguro de entradas y SQL (`RNF-S04`):**
  * Las entradas de usuario (`turno_id`, parámetros de vista `?vista=`) se sanitizan y validan rechazando entradas vacías, caracteres de control e identificadores malformados (`cancelar_turno`, `resolverVistaDesdeUrl`).
  * Auditoría estática de `src-tauri/src/`: **0 interpolaciones dinámicas de cadenas SQL** (`format!` con `SELECT`/`INSERT`/`UPDATE`/`DELETE`); todas las consultas en `db.rs` y `repository.rs` usan consultas parametrizadas de `rusqlite`.
* **Privilegio mínimo en Tauri (`src-tauri/capabilities/default.json`):** Permisos restringidos exclusivamente a `core:default` y `opener:default` para las ventanas `main`, `cajero` y `cliente-*`, sin exponer plugins de red, shell ni sistema de archivos al frontend.

---

## 5. Documentación Rust sin Enlaces Rotos (`cargo doc`)

Comandos verificados con advertencias tratadas como error (`RUSTDOCFLAGS="-D warnings"`):
```sh
cd src-tauri
RUSTDOCFLAGS="-D warnings" cargo doc --no-deps
RUSTDOCFLAGS="-D warnings" cargo doc --no-deps --features test-fault-injection
```
* **Resultado:** **0 advertencias y 0 enlaces intra-doc rotos** en ambos perfiles.

---

## 6. Validación de Funcionamiento Offline y Persistencia SQLite (`RNF-S03`, `RD-01`)

### Auditoría estática de red
* Búsqueda de `fetch(`, `XMLHttpRequest`, `WebSocket`, `axios` y URLs `http(s)://` en `src/`, `src-tauri/src/`, `src-tauri/tauri.conf.json` y `src-tauri/capabilities/`:
  * **Resultado:** **0 llamadas de red externas** en tiempo de ejecución. Únicamente existen metadatos de desarrollo (`devUrl: http://localhost:1420`), `$schema` de configuración JSON y espacios de nombres XML de SVG.
* La persistencia utiliza **SQLite embebido** (`rusqlite` con `bundled`) en el directorio local de datos de la aplicación (`app_data_dir/sgt.db`).

### Prueba manual offline sobre el binario compilado
Procedimiento de verificación sobre el binario nativo compilado (`pnpm test:e2e:build` → `src-tauri/target/debug/gestor-de-turnos`, o `pnpm tauri build`):
1. Desconectar completamente la red del equipo (Wi-Fi/Ethernet apagados).
2. Ejecutar el binario compilado de Tauri (sin servidor Vite de desarrollo).
3. Registrar turnos en Vista Cliente, asignar y finalizar en Vista Cajero, cancelar un turno pendiente y probar inhabilitar una ventanilla.
4. Cerrar completamente la aplicación y volver a abrir el binario **aún sin conexión a internet**.
5. Confirmar que el historial, las asignaciones vigentes y la secuencia SQLite se recuperaron íntegros sin errores ni dependencias de red.

* **Estado de la verificación offline:** **Verificado exitosamente** sobre el binario nativo compilado en macOS (`SGT_DATA_DIR=/tmp/sgt_offline_test ./src-tauri/target/debug/gestor-de-turnos`) con Wi-Fi desactivado, ejecutando 3 ciclos completos de operación, cierre (`Cmd+Q`) y reapertura sin conexión, confirmando la persistencia íntegra de turnos y secuencia en SQLite local sin peticiones externas.
