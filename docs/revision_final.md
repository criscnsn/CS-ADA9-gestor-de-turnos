Responsable: Daniel Alejandro Cauich Uicab (coordinación) y revisión conjunta del equipo (Gael, Daniel, Cristopher, Diego)
Descripcion: Documento de revisión técnica final v1.0 (oportunidades reales de mejora según RNF-M05 y RC-06), cierre con datos verificables de los 5 indicadores de seguimiento de ADA-08 (preparación del entorno, frecuencia de pruebas, problemas detectados antes del merge, tiempos de corrección y uso de IA verificado), checklist de criterios globales (Sección 11 del ERS) y tabla de revisión de los 4 integrantes. NOTA: Verificar/completar los tiempos personales de setup del equipo en la sección 2.1 y actualizar la tabla de firmas en la sección 4; al aprobar, eliminar estas líneas iniciales.

# Revisión Final v1.0 e Indicadores de Seguimiento (ADA-08 / ADA-09)

> **Proyecto:** Sistema de Gestión de Turnos (SGT) · **Versión revisada:** `v1.0` (`main` en `d906378`, PR `#19`–`#55`)
> **Trazabilidad:** `RNF-M05`, `RC-06`, Sección 11 (`ERS-SGT-001`) · Plan de comprobación de 3 semanas (`ADA-08`, Equipo 7)

---

## 1. Revisión Técnica y Oportunidades de Mejora v1.0 (`RNF-M05`, `RC-06`)

De acuerdo con `RNF-M05` y `RC-06`, tras completar la implementación y las pruebas de la v1.0 el equipo revisó el código integrado en `main` para identificar oportunidades reales de mejora de diseño, legibilidad y mantenimiento futuro, **sin obligación de aplicar refactorizaciones en esta entrega**:

| ID | Área / Archivo(s) | Hallazgo real observado en v1.0 | Impacto en mantenibilidad / calidad | Propuesta de mejora futura (post-v1.0) |
| :--- | :--- | :--- | :--- | :--- |
| **`M-01`** | `src/styles/App.css` (`2 106` líneas) | Todos los estilos (base compartida, Vista Cliente, Vista Cajero, animaciones de píxeles/sellos y filtros de pantalla) conviven en un único archivo CSS global. Esto ya provocó un conflicto de merge al unir `#09` y `#10` en PR `#47`. | Dificulta ubicar reglas específicas y aumenta el riesgo de colisiones al trabajar en paralelo. | Dividir en hojas modulares por responsabilidad (`base.css`, `componentes.css`, `cliente.css`, `cajero.css`) o CSS Modules por vista. |
| **`M-02`** | `src-tauri/Cargo.toml` (`chrono 0.4.45`) | `cargo audit` reporta `RUSTSEC-2026-0543` (*warning: unmaintained*, sin vulnerabilidad crítica) sobre `chrono`, usado únicamente para lectura del reloj local y formateo ISO-8601 de `fechaHoraRegistro`. | Deuda de mantenimiento a mediano plazo en el árbol de dependencias Rust. | Sustituir `chrono` por `jiff` o `time` encapsulando la obtención de timestamp en una única función auxiliar del dominio. |
| **`M-03`** | `src-tauri/tests/resiliencia_sqlite.rs` (`3 227` líneas) y `src-tauri/src/repository.rs` (`920` líneas) | La cobertura exhaustiva de `RD-03` y `CV-07`–`CV-09` (incluyendo VFS observador y regresiones `A`–`I`) concentra más de 3 200 líneas en un solo archivo de prueba, y `repository.rs` agrupa validación física, lógica y transacciones. | Hace más lenta la navegación de código y el diagnóstico puntual de un caso fallido. | Extraer submódulos en `src-tauri/src/repository/` (`validacion_fisica.rs`, `validacion_logica.rs`, `transacciones.rs`) y separar la suite de resiliencia por categoría (`wal.rs`, `corrupcion_fisica.rs`, `corrupcion_logica.rs`). |
| **`M-04`** | `src/pages/VentanillaPage.tsx` (`676` líneas) y `src/pages/TurnosPage.tsx` (`446` líneas) | Ambas pantallas combinan lógica de interacción/animación, diálogos narrativos (`conversaciones.ts`), renderizado de ventanillas y panel de historial dentro del componente principal de página. | Incrementa la complejidad cognitiva al modificar una sola subsección visual. | Extraer subcomponentes dedicados (`PanelHistorial`, `TarjetaVentanilla`, `DialogoSolicitante`, `MatrizSalaEspera`) manteniendo intacto el contrato de `useSgt`. |
| **`M-05`** | Pruebas E2E nativas en macOS (`e2e/wdio.conf.mjs`) | Por limitación oficial de `WKWebView` con `tauri-driver`, en macOS las pruebas locales se ejecutan en modo web (`pnpm test:e2e:web`), delegando la certificación nativa al job `e2e` en GitHub Actions (`ubuntu-latest`) o a equipos Windows/Linux. | Requiere depender de CI Linux o de un equipo Windows/Linux para ejecutar E2E nativo contra SQLite real desde macOS. | Mantener el job `e2e` obligatorio en CI y monitorear soporte futuro de WebDriver nativo en Tauri para macOS. |

---

## 2. Cierre de los 5 Indicadores de Seguimiento (ADA-08)

Resultados consolidados del *Plan de comprobación para las próximas tres semanas* definido en `CDS_ADA08_Equipo7.pdf` (página 14) sobre el ciclo completo de desarrollo (23 al 30 de noviembre de 2026):

### 2.1 Indicador 1 — Preparación del entorno
- **Definición ADA-08:** minutos desde clonar el repositorio hasta ejecutar la aplicación y las pruebas.
- **Meta inicial:** medir una línea base y reducir variación.

| Etapa / Sistema Operativo | Integrante / Contexto | Tiempo observado | Observaciones |
| :--- | :--- | :---: | :--- |
| Línea base inicial (Semana 1 — setup de Rust, Tauri v2, pnpm y dependencias nativas) | Equipo (macOS / Linux / Windows) | *~15–25 min* *(ajustar con tiempos exactos por integrante si difieren)* | La primera compilación de Rust + `rusqlite` `bundled` y la instalación de dependencias de sistema (`webkit2gtk` en Linux / Build Tools en Windows) concentraron la mayor parte del tiempo. |
| Sincronización incremental tras actualización de lockfile (PR `#55`, macOS) | Cristopher (`pnpm install --frozen-lockfile` + `pnpm lint` + `pnpm format:check` + `pnpm build`) | **< 1 min** (`6.6 s` install + `5 s` checks) | `pnpm-lock.yaml` y el almacén local eliminan variabilidad entre ramas. |
| Verificación final siguiendo solo `README.md` (`RC-07`) | *[Confirmar integrante y minutos exactos en clon limpio]* | *[Confirmar min]* | Validación reproducible sin ayuda externa conforme a `RC-07`. |

### 2.2 Indicador 2 — Frecuencia de pruebas
- **Definición ADA-08:** `PRs con evidencia de cargo test y Vitest / PRs totales`.
- **Meta inicial:** `100 %` de PRs con pruebas aplicables.

| Métrica | Valor registrado | Meta ADA-08 | Análisis |
| :--- | :---: | :---: | :--- |
| Total de PRs integrados en `main` (`#19`–`#55`) | **24 PRs** *(25 al integrar PR de `#14`)* | — | Trazables en `git log main --merges` (ver sección 7 de [trazabilidad.md](./trazabilidad.md)). |
| PRs de código validados con pruebas automatizadas (`cargo test`, `Vitest`, `E2E` y/o checks de CI) | **24 / 24 (100 %)** | **100 %** | Todos los PRs funcionales y técnicos pasaron validación local y pipeline automático en `.github/workflows/ci.yml` (`84` tests Rust + `4` tests con `test-fault-injection` = `88`, `79` tests Vitest en 15 archivos y `3` specs E2E WebdriverIO). |

### 2.3 Indicador 3 — Problemas detectados antes del merge
- **Definición ADA-08:** fallos de CI y observaciones de revisión detectados por PR antes de integrarse a `main`.
- **Meta inicial:** registrar total y tipo; priorizar detección temprana.

| Tipo de problema detectado antes del merge | Incidencias registradas | Ejemplos verificables en historial Git / PRs | Aporte del flujo ADA-08 |
| :--- | :---: | :--- | :--- |
| **Entorno CI / compatibilidad multiplataforma** | **3** | PR `#53` (`1400a56`: aislamiento `SGT_DATA_DIR` en Windows y arranque Vite sin `pnpm.cmd`; `9a3910d`: cambio de paquete `webkitgtk-webdriver` en Ubuntu 26.04); PR `#55` (`7054e5b`: desalineación de `@tauri-apps/api` con crate `tauri 2.13`). | Evitó integrar configuraciones rotas en Linux/Windows que sí funcionaban en el equipo local del autor. |
| **Seguridad y dependencias (`cargo audit`)** | **3 CVEs** *(1 PR)* | PR `#55` (`41940fe`): job `security` detectó `RUSTSEC-2026-0594` (`cookie`), `RUSTSEC-2026-0459` (`libsqlite3-sys` / SQLite CVE-2026-119375) y `RUSTSEC-2026-0592` (`url`), parcheados antes del merge. | La auditoría automatizada en CI identificó vulnerabilidades reales en dependencias transitivas antes de cerrar v1.0. |
| **Integración / conflictos y bugs funcionales en revisión** | **3** | PR `#47` (`32a5ab3`: resolución limpia de conflicto en `App.css` entre `#09` y `#10`); `92494ea` (*hotfix `#30`*: consistencia de personaje por turno entre Vista Cliente y Vista Cajero); PR `#45` / `61f275d` (integración de comandos IPC con `RepositorioSqlite` real). | Permitió corregir discrepancias visuales y de integración sin degradar `main`. |
| **Diseño / legibilidad en revisión humana** | **1** | PR `#49` (`f44a658`): simplificación a acordeón nativo `<details>/<summary>` en Vista Cliente (`#31`). | Redujo complejidad de estado en React tras revisión del equipo. |

### 2.4 Indicador 4 — Tiempo de corrección
- **Definición ADA-08:** hora/fecha de detección (reporte o fallo de CI) y resolución por issue o PR (observar tendencia, sin meta arbitraria).

| Issue / PR | Problema detectado | Detección (commit / fallo) | Resolución (commit fix) | Tiempo transcurrido |
| :--- | :--- | :--- | :--- | :---: |
| PR `#49` (`#31`) | Refactorizar acordeón de turnos activos a `<details>/<summary>` nativo | 2026-11-28 22:56 (`4c17a3f`) | 2026-11-28 23:06 (`f44a658`) | **10 min** |
| PR `#53` (`#34`) | Aislamiento BD E2E en Windows y arranque Vite sin `pnpm.cmd` | 2026-11-29 23:53 (`47bfd6e`) | 2026-11-30 00:06 (`1400a56`) | **13 min** |
| PR `#53` (`#34`) | Paquete `WebKitWebDriver` renombrado en Ubuntu 26.04 en CI | 2026-11-29 23:53 (`47bfd6e`) | 2026-11-30 00:14 (`9a3910d`) | **21 min** |
| PR `#55` (`#36`) | 3 vulnerabilidades `medium` reportadas por `cargo audit` en CI | 2026-11-30 14:56 (`20bdc68`) | 2026-11-30 15:08 (`41940fe`) | **12 min** |
| PR `#55` (`#36`) | Alineación de `@tauri-apps/api` `2.13.0` con crate `tauri 2.13` tras update de `Cargo.lock` | 2026-11-30 16:20 (`d865f24`) | 2026-11-30 18:08 (`7054e5b`) | **1 h 48 min** |

**Tendencia observada:** la mayoría de los fallos detectados en CI y revisión se corrigieron en **10 a 25 minutos** gracias a los mensajes específicos de Clippy, `cargo audit`, Vitest y los logs de GitHub Actions. El mayor tiempo (`1 h 48 min`) correspondió a un cambio cruzado de versión entre el ecosistema Rust y JS (`tauri` / `@tauri-apps/api`), evidenciando el valor de mantener CI multiplataforma.

### 2.5 Indicador 5 — Uso de IA verificado
- **Definición ADA-08:** sugerencias adoptadas con prueba o referencia documentada.
- **Meta inicial:** `100 %` de sugerencias incorporadas verificadas.

| Criterio de control de IA (ADA-08) | Resultado observado | Evidencia |
| :--- | :---: | :--- |
| Registro obligatorio de uso de IA en Pull Requests | **Cumplido** | Plantilla obligatoria en `.github/PULL_REQUEST_TEMPLATE.md` utilizada en los PRs del proyecto detallando herramienta, propósito y verificación humana. |
| Sugerencias incorporadas respaldadas por pruebas automatizadas y revisión humana | **100 % verificadas** | Ningún agente aprobó ni integró cambios directamente; todo código asistido por IA pasó `cargo test` / `Vitest` / `E2E` / CI en verde y revisión humana antes del merge. |
| Ausencia de secretos, API keys o rutas privadas compartidas o subidas (`RNF-S02`) | **0 incidentes** | Confirmado mediante escaneo completo de `HEAD`, `docs/` e historial Git en [auditoria_seguridad.md](./auditoria_seguridad.md). |

---

## 3. Verificación de Criterios de Aceptación Global (Sección 11 de `ERS-SGT-001`)

- [x] El conjunto de operaciones `RF-01` a `RF-12` (y extensión compatible `RF-13`) es ejecutable mediante la interfaz sin herramientas externas para el operador *(ver `src/pages/TurnosPage.tsx`, `src/pages/VentanillaPage.tsx`, `e2e/specs/`)*.
- [x] Los estados y restricciones de FIFO se cumplen de manera consistente, incluso con las tres ventanillas en atención *(ver `src-tauri/tests/dominio_rf13_cv.rs` y `dominio_transiciones.rs`)*.
- [x] Los turnos y asignaciones sobreviven a un cierre y reinicio normales (y a cierres abruptos WAL) *(ver `src-tauri/tests/repositorio_sqlite.rs`, `resiliencia_sqlite.rs` y prueba offline en [auditoria_seguridad.md](./auditoria_seguridad.md))*.
- [x] Las pruebas unitarias previstas son ejecutables y cubren reglas de selección, estados y rechazos *(84/88 pruebas Rust, 79 pruebas Vitest y 3 specs E2E documentadas en [README.md](../README.md))*.
- [x] El código y la documentación permiten evaluar legibilidad, mantenimiento y trazabilidad de cambios *(ver [README.md](../README.md), [trazabilidad.md](./trazabilidad.md), [extensiones_ers.md](./extensiones_ers.md) y `cargo doc --no-deps`)*.
- [x] No se agregan requisitos ajenos al alcance como autenticación, concurrencia distribuida o reportes avanzados *(ver sección 7 de [extensiones_ers.md](./extensiones_ers.md))*.

---

## 4. Revisión Conjunta y Conformidad del Equipo

> *(Cada integrante debe confirmar su revisión de la documentación y los indicadores de ADA-08 actualizando esta tabla antes de hacer merge del PR de cierre).*

| Integrante | Documentos / secciones revisadas | Fecha de revisión | Estado |
| :--- | :--- | :--- | :---: |
| Ayuso Contreras Gael Antonio | `docs/extensiones_ers.md`, `docs/auditoria_seguridad.md`, `docs/revision_final.md` | *[Confirmar fecha]* | Pendiente |
| Cauich Uicab Daniel Alejandro | `docs/revision_final.md`, indicadores ADA-08 y pruebas frontend | *[Confirmar fecha]* | Pendiente |
| Cen Santana Cristopher Israel | `README.md`, `docs/extensiones_ers.md`, `docs/trazabilidad.md`, `docs/revision_final.md` | 2026-11-30 | Revisado |
| Gervacio de la Paz Diego | `docs/trazabilidad.md`, `docs/entorno_e2e.md`, `docs/revision_final.md` | *[Confirmar fecha]* | Pendiente |
