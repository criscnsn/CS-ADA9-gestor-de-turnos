Responsable: Gael Antonio Ayuso Contreras
Descripcion: Documento que justifica y explica las extensiones controladas implementadas sobre el ERS base (ERS-SGT-001): RF-13 (habilitar/inhabilitar ventanillas), persistencia local con SQLite embebido (rusqlite) y arquitectura multiventana local (Vista Cliente / Vista Cajero), demostrando compatibilidad total con RC-01–RC-07, CV-01–CV-10 y la Sección 2.3 (Alcance excluido). Al revisar y aprobar, eliminar estas dos líneas iniciales.

# Extensiones al ERS Base y Compatibilidad (`ERS-SGT-001`)

> **Proyecto:** Sistema de Gestión de Turnos (SGT) · **Especificación base:** `ERS-SGT-001` v1.0 (ADA-09)
> **Trazabilidad:** Secciones 2.3, 2.4, 8 (`RC-01`–`RC-07`), 9 (`CV-01`–`CV-10`), 11 (*Criterios de aceptación global*) y `RNF-M04`

---

## 1. Propósito y relación con `ERS-SGT-001`

El Sistema de Gestión de Turnos (SGT) implementa de forma íntegra los 12 requisitos funcionales (`RF-01`–`RF-12`), las 10 reglas de negocio (`RN-01`–`RN-10`), los requisitos de interfaz y datos (`RI-01`–`RI-03`, `RD-01`–`RD-03`), los requisitos no funcionales (`RNF-U/S/M/R/P`) y los 10 casos de verificación de referencia (`CV-01`–`CV-10`) de `ERS-SGT-001` v1.0.

Adicionalmente, el equipo adoptó **tres decisiones/extensiones controladas** (`RF-13`, persistencia local en SQLite embebido con `rusqlite` y arquitectura multiventana local en Tauri v2). Este documento demuestra técnicamente que dichas extensiones:

1. Son **compatibles hacia atrás** con el comportamiento esperado por defecto del ERS.
2. Refuerzan la integridad de datos, la operabilidad y la verificabilidad local.
3. **No introducen ningún elemento del alcance excluido** (Sección 2.3 y Sección 11 de `ERS-SGT-001`).

---

## 2. Extensión 1 — `RF-13`: Habilitar e inhabilitar ventanillas operativas

### 2.1 Motivación y comportamiento
En operación real de módulos de trámites, una ventanilla puede pausar temporalmente su atención (descanso, cambio de turno o mantenimiento) sin dejar de formar parte del catálogo fijo de tres ventanillas (`V01`, `V02`, `V03`). `RF-13` añade el comando IPC `cambiar_estado_ventanilla(ventanilla_id, habilitada)` con las siguientes invariantes estrictas:

1. **Catálogo fijo intacto (`RN-03`, `RC-03`):** siguen existiendo exactamente tres ventanillas predefinidas (`V01`, `V02`, `V03`). No se permiten altas, bajas ni edición de nombres o cantidad de ventanillas.
2. **Comportamiento inicial idéntico al ERS:** al inicializar una base de datos nueva, las tres ventanillas arrancan habilitadas (`habilitada = 1`). Si no se utiliza `RF-13`, el flujo operativo es 100 % equivalente al de `RF-01`–`RF-12`.
3. **Protección de atención vigente:** se rechaza inhabilitar una ventanilla que tiene un turno `EN_ATENCION` (`AppError::VentanillaOcupada`), preservando el estado sin cambios (`RNF-R02`).
4. **Mínimo una ventanilla activa:** se rechaza inhabilitar la última ventanilla habilitada (`AppError::UltimaVentanillaActiva`), garantizando que el sistema siempre pueda despachar la cola FIFO.
5. **Protección en asignación:** intentar asignar un turno en una ventanilla inhabilitada se rechaza con `AppError::VentanillaInhabilitada` sin alterar la fila ni los turnos.

### 2.2 Evidencia de implementación y verificación
- **Dominio puro Rust:** `src-tauri/src/domain/ventanillas.rs` y `src-tauri/src/domain/transiciones.rs`.
- **Integridad a nivel SQLite:** trigger `trg_ventanillas_minimo_una_habilitada` y restricciones `CHECK` en `src-tauri/migrations/001_initial.sql` (documentado en [esquema_bd.md](./esquema_bd.md)).
- **Contrato IPC y UI:** `cambiar_estado_ventanilla` en [contrato_base.md](./contrato_base.md), controles en `src/pages/VentanillaPage.tsx`.
- **Pruebas automatizadas:** `rf13_inhabilitar_dos_libres_se_permite_y_la_tercera_se_bloquea`, `rf13_inhabilitar_ventanilla_ocupada_se_bloquea`, `rf13_ventanilla_inhabilitada_no_recibe_turnos_y_al_rehabilitar_si` y `rf13_repetir_el_estado_actual_no_falla_ni_cambia_nada` en `src-tauri/tests/dominio_rf13_cv.rs`, más validaciones de UI en `src/pages/VentanillaPage.test.tsx`.

---

## 3. Extensión 2 — Persistencia local con SQLite embebido (`rusqlite`)

### 3.1 Motivación y arquitectura
En lugar de serializar archivos planos JSON/CSV vulnerables a escrituras truncadas o pérdida de atomicidad, la persistencia se implementó mediante **SQLite 3 embebido** compilado estáticamente desde Rust (`rusqlite = { version = "0.41", features = ["bundled"] }`, `libsqlite3-sys 0.39.1` con SQLite `>= 3.54.0`).

### 3.2 Cómo refuerza el ERS sin violar `RC-04` ni `RD-01`
- **100 % local y sin servidor externo (`RD-01`, `RC-04`, `RNF-S03`):** el archivo `sgt.db` vive en `app_data_dir()` (o en `SGT_DATA_DIR` durante pruebas), sin procesos externos, sin cuentas y sin tráfico de red.
- **Atomicidad real (`RD-02`, `RF-12`, `CV-09`):** toda operación mutadora (`registrar_turno`, `asignar_siguiente`, `finalizar_atencion`, `cancelar_turno`, `cambiar_estado_ventanilla`) corre en Rust bajo el patrón *borrador en memoria → transacción SQLite `BEGIN IMMEDIATE ... COMMIT` → publicación en memoria + evento IPC*. Si ocurre un fallo de escritura en cualquier punto, SQLite hace `ROLLBACK`, la memoria queda intacta y nunca se anuncia éxito falso.
- **Detección estricta de corrupción (`RD-03`):** al abrir una base existente, `src-tauri/src/repository.rs` inspecciona cabeceras físicas del archivo y del WAL, ejecuta `PRAGMA integrity_check` y `PRAGMA foreign_key_check`, valida `schema_migrations`, tabla `secuencias` e invariantes lógicas. Ante cualquier daño devuelve `BASE_DATOS_CORRUPTA` **sin sobrescribir el archivo ni crear sidecars `-wal`/`-shm` huérfanos**.
- **Secuencia persistente y recuperación WAL (`CV-07`, `CV-08`, `RNF-R01`):** `PRAGMA journal_mode = WAL` permite recuperar operaciones confirmadas tras cierres abruptos, y la tabla `secuencias` garantiza que los IDs (`T-0001`, `T-0002`, ...) nunca se reutilicen después de reiniciar.
- **Extensibilidad controlada (`schema_migrations`):** mantiene versionado explícito del esquema sin alterar el alcance de tres ventanillas fijas.

### 3.3 Evidencia de implementación y verificación
- **Esquema e inicialización:** `src-tauri/migrations/001_initial.sql`, `src-tauri/src/db.rs`, [esquema_bd.md](./esquema_bd.md).
- **Repositorio y resiliencia:** `src-tauri/src/repository.rs`, `src-tauri/tests/repositorio_sqlite.rs` (13 pruebas), `src-tauri/tests/resiliencia_sqlite.rs` (21 pruebas con `--features test-fault-injection`, incluyendo `CV-07`, `CV-08`, `CV-09` y regresiones `A`–`I`).
- **Rendimiento verificado (`RNF-P01`):** `src-tauri/tests/benchmark_200_turnos.rs` y [benchmark_rendimiento.md](./benchmark_rendimiento.md) (`1.448 ms` máx. en operaciones interactivas con 200 turnos, `< 0.08 %` del límite de `2 000 ms`).

---

## 4. Extensión 3 — Arquitectura multiventana local (Vista Cliente y Vista Cajero)

### 4.1 Motivación y diseño
Para facilitar el uso operativo en un módulo de trámites (por ejemplo, una pantalla para el operador de ventanillas y una pantalla secundaria para el público que saca turno y consulta la sala de espera desde el mismo equipo), el frontend ofrece dos vistas coordinadas desde una pantalla selector inicial (`src/components/SelectorVista.tsx`):

- **Vista Cajero (`?vista=cajero`):** ventana única (*singleton*) para gestionar `V01`–`V03`, fila FIFO, `Asignar siguiente`, `Finalizar`, `Cancelar`, `RF-13` e historial completo (`src/pages/VentanillaPage.tsx`).
- **Vista Cliente (`?vista=cliente`):** una o más ventanas locales de sala de espera donde se consultan las ventanillas activas, la fila FIFO y se pueden registrar o cancelar turnos en espera (`src/pages/TurnosPage.tsx`).

### 4.2 Sincronización local y cumplimiento de `RC-02` / `RC-05`
- **Una sola instancia y una sola BD (`RC-02`):** todas las ventanas (`main`, `cajero`, `cliente-*`) pertenecen al **mismo proceso nativo de Tauri**, comparten un único coordinador protegido con `Mutex` en Rust (`src-tauri/src/comandos.rs`) y leen/escriben sobre la **misma base `sgt.db` local**. No existe servidor web público, red ni concurrencia distribuida entre computadoras.
- **Sin cuentas ni autenticación (`RC-05`):** elegir *Vista Cliente* o *Vista Cajero* es únicamente una selección de pantalla operativa local, no un sistema de usuarios, contraseñas ni control de acceso por roles.
- **Sincronización en tiempo real (`RI-02`):** cada commit confirmado en SQLite emite el evento IPC local `sgt://estado-actualizado` a todas las ventanas abiertas, que refrescan su vista vía `src/services/ventanaSync.ts` y `src/state/SgtProvider.tsx`.

### 4.3 Evidencia de implementación y verificación
- **Backend multiventana:** `src-tauri/src/windows.rs`, `src-tauri/capabilities/default.json` (privilegio mínimo restringido a `main`, `cajero`, `cliente-*`).
- **Frontend:** `src/components/SelectorVista.tsx`, `src/services/ventanaSync.ts`, `src/services/tauriSgtClient.ts`.
- **Pruebas automatizadas:** `src-tauri/tests/multiventana.rs` (5 pruebas), `src/services/ventanaSync.test.ts`, `src/services/tauriSgtClient.test.ts` y pruebas E2E en `e2e/specs/`.

---

## 5. Compatibilidad con las Restricciones de Diseño y Operación (`RC-01`–`RC-07`)

| Restricción | Descripción en `ERS-SGT-001` | Compatibilidad con las extensiones | Evidencia en el repositorio |
| :--- | :--- | :--- | :--- |
| **`RC-01`** | Lenguaje, framework y tipo de interfaz de libre elección del equipo. | **Totalmente compatible.** Tauri v2 + Rust + React/TS + SQLite es una elección válida bajo `RC-01`. | [README.md](../README.md), `package.json`, `src-tauri/Cargo.toml` |
| **`RC-02`** | Un único operador local y una sola instancia funcional; sin sincronización entre equipos. | **Totalmente compatible.** Las múltiples ventanas locales corren dentro del mismo proceso Tauri y comparten un único estado `Sgt` + `sgt.db` sin red. | `src-tauri/src/windows.rs`, `src-tauri/src/comandos.rs`, [auditoria_seguridad.md](./auditoria_seguridad.md) |
| **`RC-03`** | Tres ventanillas predefinidas (`V01`–`V03`); sin altas, bajas ni modificaciones. | **Totalmente compatible.** `RF-13` solo conmuta `habilitada` (`0`/`1`) sobre las 3 filas fijas `V01`, `V02`, `V03`; el esquema impide crear o eliminar ventanillas. | `src-tauri/migrations/001_initial.sql`, `src-tauri/src/domain/ventanillas.rs` |
| **`RC-04`** | Persistencia local en archivo o base de datos; sin obligación de servidor externo. | **Totalmente compatible.** `rusqlite` con `bundled` opera sobre un archivo local `sgt.db` sin servidor ni daemon externo. | `src-tauri/src/db.rs`, `src-tauri/src/repository.rs`, [esquema_bd.md](./esquema_bd.md) |
| **`RC-05`** | Sin autenticación, autorización por roles ni datos personales de solicitantes. | **Totalmente compatible.** No hay login, contraseñas ni captura de datos personales; solo un selector de vista operativa local y turnos anónimos (`T-0001`). | `src/components/SelectorVista.tsx`, `src/types/sgt.ts` |
| **`RC-06`** | Sin obligación de refactorización durante construcción; revisión final de oportunidades. | **Totalmente compatible.** Las mejoras detectadas en la v1.0 se documentan sin obligación de refactorizar en esta entrega. | [revision_final.md](./revision_final.md) |
| **`RC-07`** | Ejecutable y verificable únicamente con los recursos y herramientas declarados en su documentación. | **Totalmente compatible.** Todos los prerrequisitos, comandos de ejecución, pruebas unitarias, benchmark y E2E están declarados en `README.md` y `docs/entorno_e2e.md`. | [README.md](../README.md), [entorno_e2e.md](./entorno_e2e.md) |

---

## 6. Compatibilidad con los Casos de Verificación de Referencia (`CV-01`–`CV-10`)

| Caso | Escenario resumido (`ERS-SGT-001`) | Compatibilidad con las extensiones | Pruebas que lo verifican |
| :--- | :--- | :--- | :--- |
| **`CV-01`** | Registrar T1, T2, T3; asignar desde V02 y V01. | **Sin alteración.** Las 3 ventanillas inician habilitadas y respetan FIFO por secuencia numérica. | `dominio_rf13_cv::cv01_asignar_v02_y_luego_v01_respeta_fifo`, `dominio_transiciones::cv01_*` |
| **`CV-02`** | Intentar asignar sobre V02 ocupada (rechazo sin cambios). | **Sin alteración.** Rechazo controlado en dominio; `RF-13` añade el caso análogo de ventanilla inhabilitada sin afectar el caso ocupado. | `dominio_rf13_cv::cv02_asignar_en_ventanilla_ocupada_se_rechaza_sin_cambios`, `dominio_transiciones::cv02_y_rf13_*` |
| **`CV-03`** | Con 3 ventanillas ocupadas, impedir cuarta atención. | **Sin alteración.** El catálogo sigue limitado estrictamente a `V01`–`V03` (`[Ventanilla; 3]`). | `dominio_rf13_cv::cv03_con_tres_ventanillas_ocupadas_no_hay_cuarta_atencion`, `dominio_transiciones::cv03_*` |
| **`CV-04`** | Finalizar en V02 y volver a asignar desde V02. | **Sin alteración.** Libera la ventanilla en dominio + SQLite y sincroniza todas las ventanas abiertas. | `dominio_rf13_cv::cv04_finalizar_v02_libera_y_toma_el_siguiente`, `e2e/specs/atencion-completa.e2e.mjs` |
| **`CV-05`** | Cancelar T2 en espera; siguiente asignación omite T2. | **Sin alteración.** Confirmación modal en UI, transición a `CANCELADO` en SQLite y omisión FIFO. | `dominio_rf13_cv::cv05_cancelar_t2_en_espera_y_la_asignacion_lo_omite`, `e2e/specs/cancelacion-confirmacion.e2e.mjs` |
| **`CV-06`** | Intentar cancelar turno En atención (rechazo sin cambios). | **Sin alteración.** Validado en dominio Rust y reflejado en UI sin mutar datos. | `dominio_rf13_cv::cv06_cancelar_turno_no_en_espera_o_id_invalido_se_rechaza_sin_cambios`, `dominio_transiciones::cv06_y_rf09_*` |
| **`CV-07`** | Reiniciar con T1 En atención y T2 En espera; recuperar estado y orden. | **Reforzado por SQLite WAL.** Recupera íntegramente tras cierre normal y cierre abrupto real. | `resiliencia_sqlite::cv07_recuperacion_wal_real_tras_cierre_abrupto_con_frames_pendientes`, `repositorio_sqlite::registro_asignacion_finalizacion_cancelacion_y_ventanillas_persisten_exactos` |
| **`CV-08`** | Reiniciar tras crear varios IDs; sin reutilización de identificadores. | **Reforzado por tabla `secuencias`.** Conserva el contador monotónico incluso tras reinicios limpios/abruptos y huecos. | `resiliencia_sqlite::cv08_reinicios_limpios_y_abruptos_con_huecos_no_reutilizan_secuencias`, `repositorio_sqlite::reinicio_no_reutiliza_secuencias_y_conserva_contador_mayor_que_max_secuencia` |
| **`CV-09`** | Interrumpir guardado mediante mecanismo de prueba; sin estado parcial ni falso éxito. | **Reforzado por transacciones `BEGIN IMMEDIATE` + inyección de fallos.** Rollback automático sin emitir evento ni actualizar memoria. | `resiliencia_sqlite::cv09_fallo_despues_de_turnos_*`, `cv09_fallo_despues_de_ventanillas_*`, `cv09_fallo_antes_de_commit_*`, `comandos_sqlite::fallo_de_escritura_deja_memoria_intacta_sin_evento_y_sin_cambios_en_disco` |
| **`CV-10`** | Mostrar turnos Atendido y Cancelado en historial. | **Sin alteración.** Todos los estados permanecen persistidos en `turnos` y visibles en la pestaña Historial de Vista Cajero. | `dominio_rf13_cv::cv10_historial_conserva_atendidos_y_cancelados`, `src/pages/VentanillaPage.test.tsx`, `e2e/specs/atencion-completa.e2e.mjs` |

---

## 7. Confirmación respecto al Alcance Excluido (Sección 2.3 y Sección 11)

Se verificó sobre la v1.0 (`main`) que **ninguno** de los elementos excluidos explícitamente por la Sección 2.3 y la Sección 11 de `ERS-SGT-001` fue incorporado al sistema:

- **Sin prioridades de atención:** todos los turnos comparten una única cola FIFO estricta por secuencia numérica (`RN-01`, `RN-02`).
- **Sin gestión dinámica de ventanillas:** no existen altas, bajas ni renombrado; solo las 3 ventanillas fijas `V01`, `V02` y `V03` (`RN-03`, `RC-03`).
- **Sin múltiples sedes ni concurrencia distribuida:** el ejecutable opera en un solo equipo local sobre un único archivo `sgt.db` (`RC-02`, `RNF-S03`).
- **Sin autenticación, perfiles ni datos personales:** no se solicitan usuarios, contraseñas, correos, matrículas ni nombres del solicitante (`RC-05`).
- **Sin notificaciones externas, cálculo de tiempos de espera, reportes, exportaciones ni despliegue público:** no existen llamadas de red salientes ni servicios remotos (confirmado en [auditoria_seguridad.md](./auditoria_seguridad.md)).
- **Sin atención automática en segundo plano:** todas las transiciones (`Asignar siguiente`, `Finalizar`, `Cancelar`) requieren acción explícita del operador/usuario.
