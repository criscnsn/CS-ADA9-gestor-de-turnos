# Matriz de Trazabilidad Completa (`ERS-SGT-001` ↔ Issues, PRs y Pruebas)

> **Proyecto:** Sistema de Gestión de Turnos (SGT) · **Especificación base:** `ERS-SGT-001` v1.0 (Sección 10 y Sección 11)
> **Estado base auditado:** `main` en commit `d906378` (PR `#19` a PR `#55`) + entrega documental de Issue `#14` (GH `#37`)

---

## 1. Requisitos Funcionales (`RF-01`–`RF-12` y extensión `RF-13`)

| ID | Requisito (`ERS-SGT-001`) | Issue(s) | PR(s) en `main` | Implementación principal | Casos `CV` / Pruebas verificables |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`RF-01`** | Consultar ventanillas (`V01`–`V03` y estado) | `#03-A`, `#06`, `#09`, `#10`, `#11` | `#22`, `#25`, `#29`, `#47`, `#48` | `src-tauri/src/domain/consultas.rs`, `src-tauri/src/comandos.rs`, `src/pages/VentanillaPage.tsx`, `src/pages/TurnosPage.tsx` | `CV-01`; `dominio_registro_consultas::estado_inicial_tiene_tres_ventanillas_habilitadas_y_sin_turnos`, `VentanillaPage.test.tsx`, `TurnosPage.test.tsx` |
| **`RF-02`** | Registrar turno (ID único, secuencia, fecha/hora, `En espera`) | `#03-A`, `#05-A`, `#06`, `#10`, `#11` | `#22`, `#25`, `#40`, `#29`, `#47`, `#48` | `src-tauri/src/domain/registro.rs`, `src-tauri/src/repository.rs`, `src/pages/TurnosPage.tsx` | `CV-01`, `CV-08`; `dominio_registro_consultas::registrar_turnos_genera_secuencia_monotonica_*`, `e2e/specs/atencion-completa.e2e.mjs` |
| **`RF-03`** | Consultar fila (`En espera` en orden ascendente FIFO) | `#03-A`, `#06`, `#09`, `#10` | `#22`, `#25`, `#29`, `#47` | `src-tauri/src/domain/consultas.rs`, `src/pages/salaEspera.ts`, `src/pages/TurnosPage.tsx`, `src/pages/VentanillaPage.tsx` | `CV-01`, `CV-05`; `dominio_registro_consultas::fila_se_ordena_por_secuencia_numerica_*`, `TurnosPage.test.tsx` |
| **`RF-04`** | Asignar siguiente turno a ventanilla libre | `#03-B`, `#04`, `#06`, `#09`, `#11` | `#23`, `#25`, `#26`, `#29`, `#47`, `#48` | `src-tauri/src/domain/transiciones.rs`, `src-tauri/src/comandos.rs`, `src/pages/VentanillaPage.tsx` | `CV-01`, `CV-04`; `dominio_rf13_cv::cv01_*`, `dominio_transiciones::cv01_*`, `e2e/specs/atencion-completa.e2e.mjs` |
| **`RF-05`** | Rechazar asignaciones imposibles (ocupada, inhabilitada o fila vacía) | `#03-B`, `#04`, `#09` | `#23`, `#25`, `#26`, `#47` | `src-tauri/src/domain/transiciones.rs`, `src/state/sgtErrors.ts`, `src/pages/VentanillaPage.tsx` | `CV-02`, `CV-03`; `dominio_rf13_cv::cv02_*`, `dominio_rf13_cv::cv03_*`, `dominio_transiciones::cv02_y_rf13_*` |
| **`RF-06`** | Finalizar atención (`Atendido` y liberar ventanilla) | `#03-B`, `#04`, `#06`, `#09`, `#11` | `#23`, `#25`, `#26`, `#29`, `#47`, `#48` | `src-tauri/src/domain/transiciones.rs`, `src-tauri/src/comandos.rs`, `src/pages/VentanillaPage.tsx` | `CV-04`; `dominio_rf13_cv::cv04_*`, `dominio_transiciones::cv04_y_rf07_*`, `e2e/specs/atencion-completa.e2e.mjs` |
| **`RF-07`** | Rechazar finalización inválida (ventanilla libre) | `#03-B`, `#09` | `#23`, `#25`, `#47` | `src-tauri/src/domain/transiciones.rs`, `src/pages/VentanillaPage.tsx` | `CV-04`; `dominio_transiciones::cv04_y_rf07_finalizar_libera_ventanilla_conserva_historial_y_rechaza_ventanilla_libre` |
| **`RF-08`** | Cancelar turno pendiente (`En espera` → `Cancelado`, sin borrar historial) | `#03-B`, `#04`, `#08-B`, `#09`, `#10` | `#23`, `#25`, `#26`, `#43`, `#47` | `src-tauri/src/domain/transiciones.rs`, `src/components/ConfirmacionModal.tsx`, `src/pages/TurnosPage.tsx`, `src/pages/VentanillaPage.tsx` | `CV-05`; `dominio_rf13_cv::cv05_*`, `ConfirmacionModal.test.tsx`, `e2e/specs/cancelacion-confirmacion.e2e.mjs` |
| **`RF-09`** | Rechazar cancelación inválida (ID inexistente o estado `!= En espera`) | `#03-B`, `#04`, `#09` | `#23`, `#25`, `#26`, `#47` | `src-tauri/src/domain/transiciones.rs`, `src/state/sgtErrors.ts` | `CV-06`; `dominio_rf13_cv::cv06_*`, `dominio_transiciones::cv06_y_rf09_*` |
| **`RF-10`** | Consultar historial simple (los 4 estados con ID, fecha, estado y ventanilla) | `#03-A`, `#04`, `#09` | `#22`, `#25`, `#26`, `#47` | `src-tauri/src/domain/consultas.rs`, `src/pages/VentanillaPage.tsx` | `CV-10`; `dominio_rf13_cv::cv10_*`, `dominio_registro_consultas::consulta_de_fila_e_historial_*`, `VentanillaPage.test.tsx`, `e2e/specs/atencion-completa.e2e.mjs` |
| **`RF-11`** | Persistir y recuperar turnos, secuencias y asignaciones tras reinicio | `#05-A`, `#05-B`, `#06`, `#11`, `#13` | `#20`, `#40`, `#41`, `#45`, `#48`, `#55` | `src-tauri/migrations/001_initial.sql`, `src-tauri/src/db.rs`, `src-tauri/src/repository.rs` | `CV-07`, `CV-08`; `repositorio_sqlite.rs` (13 tests), `resiliencia_sqlite.rs` (21 tests), prueba offline en [auditoria_seguridad.md](./auditoria_seguridad.md) |
| **`RF-12`** | Retroalimentación clara y sin falso éxito cuando falla la persistencia | `#06`, `#08-A`, `#08-B`, `#11` | `#29`, `#42`, `#43`, `#44`, `#45`, `#48` | `src-tauri/src/comandos.rs`, `src/state/SgtProvider.tsx`, `src/components/NotificacionBanner.tsx` | `CV-09`; `comandos::tests::fallo_de_persistencia_deja_memoria_intacta_y_sin_evento`, `comandos_sqlite::fallo_de_escritura_*`, `NotificacionBanner.test.tsx`, `SgtProvider.test.tsx` |
| **`RF-13`** | *(Extensión)* Habilitar / inhabilitar ventanilla libre (mín. 1 activa, prohibido si está ocupada) | `#04`, `#05-A`, `#06`, `#09`, `#11` | `#20`, `#26`, `#29`, `#40`, `#47`, `#48` | `src-tauri/src/domain/ventanillas.rs`, `src-tauri/migrations/001_initial.sql`, `src/pages/VentanillaPage.tsx` | `dominio_rf13_cv::rf13_*` (4 tests), `db::tests::protege_regla_minimo_una_ventanilla_activa_*`, `VentanillaPage.test.tsx`, [extensiones_ers.md](./extensiones_ers.md) |

---

## 2. Reglas de Negocio (`RN-01`–`RN-10`)

| ID | Regla vinculante (`ERS-SGT-001`) | Issue(s) / PR(s) | Implementación (dominio / BD) | Pruebas que la verifican |
| :--- | :--- | :--- | :--- | :--- |
| **`RN-01`** | Todos los turnos comparten una sola cola FIFO sin prioridades. | `#03-A`, `#04` / `#22`, `#25`, `#26` | `src-tauri/src/domain/registro.rs`, `consultas.rs` | `dominio_registro_consultas::registrar_turnos_*`, `dominio_rf13_cv::cv01_*` |
| **`RN-02`** | El orden FIFO se determina por secuencia numérica creciente (no por orden alfabético del ID ni reloj). | `#03-A`, `#05-A` / `#22`, `#25`, `#40` | `src-tauri/src/domain/consultas.rs`, tabla `secuencias` en `001_initial.sql` | `dominio_registro_consultas::fila_se_ordena_por_secuencia_numerica_y_no_por_id_alfabetico_ni_reloj`, `resiliencia_sqlite::cv08_*` |
| **`RN-03`** | Solo existen las ventanillas `V01`, `V02` y `V03` predefinidas. | `#02`, `#03-A`, `#05-A` / `#20`, `#21`, `#22` | `enum VentanillaId` en `src-tauri/src/models/mod.rs`; siembra fija de `V01`–`V03` y `CHECK` de formato `V<dígitos>` en `001_initial.sql`; la carga desde SQLite rechaza cualquier otro ID (`repository.rs`) | `contrato_json::rechaza_enums_desconocidos_y_cantidad_incorrecta_de_ventanillas`, `db::tests::valida_restricciones_*`, `dominio_rf13_cv::cv03_*` |
| **`RN-04`** | Solo puede existir un turno `En atención` por ventanilla. | `#03-B`, `#05-A` / `#20`, `#23`, `#25`, `#40` | `src-tauri/src/domain/transiciones.rs`, índice único parcial `ux_turnos_un_activo_por_ventanilla` (`WHERE estado = 'EN_ATENCION'`) en `001_initial.sql` | `dominio_rf13_cv::cv02_*`, `db::tests::impide_duplicar_atencion_por_ventanilla_o_asignar_mismo_turno_dos_veces` |
| **`RN-05`** | Un turno no puede estar `En atención` en dos ventanillas. | `#03-B`, `#05-A` / `#20`, `#23`, `#25`, `#40` | `src-tauri/src/domain/transiciones.rs`, restricción `UNIQUE` en `ventanillas.turno_actual_id` (`001_initial.sql`) | `db::tests::impide_duplicar_atencion_por_ventanilla_o_asignar_mismo_turno_dos_veces`, `dominio_transiciones::cv03_*` |
| **`RN-06`** | Asignar un turno inicia inmediatamente su atención. | `#03-B` / `#23`, `#25` | `src-tauri/src/domain/transiciones.rs` (`asignar_siguiente`) | `dominio_transiciones::cv01_*`, `dominio_rf13_cv::cv01_*` |
| **`RN-07`** | Solo un turno `En espera` puede cancelarse (`En atención`, `Atendido` y `Cancelado` se rechazan). | `#03-B`, `#04` / `#23`, `#25`, `#26` | `src-tauri/src/domain/transiciones.rs` (`cancelar_turno`) | `dominio_rf13_cv::cv05_*`, `dominio_rf13_cv::cv06_*`, `dominio_transiciones::cv06_y_rf09_*` |
| **`RN-08`** | Solo un turno `En atención` puede finalizarse y pasar a `Atendido`. | `#03-B`, `#04` / `#23`, `#25`, `#26` | `src-tauri/src/domain/transiciones.rs` (`finalizar_atencion`) | `dominio_rf13_cv::cv04_*`, `dominio_transiciones::cv04_y_rf07_*` |
| **`RN-09`** | `Atendido` y `Cancelado` son estados terminales y permanecen en el historial. | `#03-B`, `#04`, `#05-A` / `#20`, `#23`, `#26`, `#40` | `src-tauri/src/domain/transiciones.rs`, triggers de inmutabilidad en `001_initial.sql` | `dominio_rf13_cv::cv10_*`, `repositorio_sqlite::operaciones_posteriores_preservan_historial_terminal_y_rechazan_modificarlo` |
| **`RN-10`** | Sin turnos pendientes, solicitar asignación no altera los datos. | `#03-B`, `#04` / `#23`, `#25`, `#26` | `src-tauri/src/domain/transiciones.rs` (`AppError::FilaVacia`) | `dominio_transiciones::cv02_y_rf13_asignar_rechaza_ventanilla_ocupada_inhabilitada_y_fila_vacia_sin_mutar` |

---

## 3. Interfaces Externas y Requisitos de Datos (`RI-01`–`RI-03`, `RD-01`–`RD-03`)

| ID | Requisito (`ERS-SGT-001`) | Issue(s) / PR(s) | Implementación | Pruebas / Evidencia |
| :--- | :--- | :--- | :--- | :--- |
| **`RI-01`** | Controles visibles e identificables para todas las operaciones desde la interfaz. | `#08-B`, `#09`, `#10`, `#12-B` / `#43`, `#47`, `#51`, `#53` | `src/components/SelectorVista.tsx`, `src/pages/TurnosPage.tsx`, `src/pages/VentanillaPage.tsx` | `TurnosPage.test.tsx`, `VentanillaPage.test.tsx`, `e2e/specs/arranque.e2e.mjs`, `atencion-completa.e2e.mjs` |
| **`RI-02`** | Actualización visual consistente en fila, ventanillas e historial (sin confirmaciones contradictorias). | `#06`, `#07-A`, `#08-A`, `#11` / `#27`, `#29`, `#42`, `#48` | `src/state/SgtProvider.tsx`, `src/services/ventanaSync.ts`, `src/services/tauriSgtClient.ts`, evento `sgt://estado-actualizado` | `SgtProvider.test.tsx`, `ventanaSync.test.ts`, `tauriSgtClient.test.ts`, `e2e/specs/atencion-completa.e2e.mjs` |
| **`RI-03`** | Etiquetas en español diferenciando `Asignar siguiente`, `Finalizar` y `Cancelar`. | `#08-B`, `#09`, `#10` / `#43`, `#47` | `src/components/estadoLabels.ts`, `src/pages/VentanillaPage.tsx`, `src/pages/TurnosPage.tsx` | `EstadoBadge.test.tsx`, `VentanillaPage.test.tsx`, `e2e/specs/atencion-completa.e2e.mjs`, `cancelacion-confirmacion.e2e.mjs` |
| **`RD-01`** | Almacenamiento local sin cuentas ni conectividad externa. | `#05-A`, `#13` / `#20`, `#40`, `#55` | `src-tauri/src/db.rs`, `rusqlite` (`bundled`), `app_data_dir/sgt.db` (o `SGT_DATA_DIR/sgt.db`, usado por las pruebas E2E para aislar la base) | `db::tests::inicializa_en_archivo_real_y_conserva_datos_al_reabrir`, auditoría estática y prueba offline en [auditoria_seguridad.md](./auditoria_seguridad.md) |
| **`RD-02`** | Integridad atómica de operaciones (sin relaciones parciales ni falso éxito ante fallo). | `#05-A`, `#05-B`, `#06` / `#40`, `#41`, `#29`, `#45` | `src-tauri/src/repository.rs` (`BEGIN IMMEDIATE`), `src-tauri/src/comandos.rs` (`Sgt::ejecutar`) | `repositorio_sqlite::fallo_sql_a_mitad_de_escritura_*`, `resiliencia_sqlite::cv09_*`, `comandos_sqlite::fallo_de_escritura_*` |
| **`RD-03`** | Validación al arranque de datos persistidos sin sobrescribir silenciosamente BD dañada. | `#05-B`, `#08-A`, `#08-B` / `#41`, `#42`, `#43`, `#44` | `src-tauri/src/repository.rs`, `src/components/ErrorBaseDatosView.tsx` | `resiliencia_sqlite::rd03_fisico_*`, `rd03_logico_*`, `regresion_a..i`, `ErrorBaseDatosView.test.tsx` |

---

## 4. Requisitos No Funcionales (`RNF`)

| ID | Requisito (`ERS-SGT-001`) | Issue(s) / PR(s) | Mecanismo / Implementación | Evidencia verificable |
| :--- | :--- | :--- | :--- | :--- |
| **`RNF-U01`** | Operabilidad completa desde la interfaz sin comandos internos ni editar archivos. | `#09`, `#10`, `#11`, `#12-B` / `#47`, `#48`, `#51`, `#53` | Interfaz completa Cliente + Cajero + Selector conectada a IPC Tauri | `e2e/specs/atencion-completa.e2e.mjs`, `e2e/specs/cancelacion-confirmacion.e2e.mjs` |
| **`RNF-U02`** | Mensajes útiles con causa e identificador implicado ante errores. | `#02`, `#06`, `#08-A`, `#08-B` / `#21`, `#29`, `#42`, `#43` | `AppError` estructurado (`codigo`, `mensaje`, `recurso`), `src/state/sgtErrors.ts`, `NotificacionBanner.tsx` | `contrato_json::todos_los_errores_preservan_codigo_mensaje_y_recurso`, `sgtErrors.test.ts`, `NotificacionBanner.test.tsx` |
| **`RNF-U03`** | Estados distinguibles visual y textualmente (no depender solo de color). | `#08-B`, `#09`, `#10` / `#43`, `#47` | `src/components/EstadoBadge.tsx`, `estadoLabels.ts` (texto explícito + contraste sólido) | `EstadoBadge.test.tsx`, `TurnosPage.test.tsx`, `VentanillaPage.test.tsx` |
| **`RNF-U04`** | Prevención de errores: confirmación explícita antes de cancelar turno pendiente. | `#08-B`, `#09`, `#10`, `#12-B` / `#43`, `#47`, `#51`, `#53` | `src/components/ConfirmacionModal.tsx` | `ConfirmacionModal.test.tsx`, `TurnosPage.test.tsx`, `VentanillaPage.test.tsx`, `e2e/specs/cancelacion-confirmacion.e2e.mjs` |
| **`RNF-S01`** | Validación de reglas de estado/asignación en lógica de negocio (independiente de UI). | `#03-A`, `#03-B`, `#04`, `#13` / `#22`, `#25`, `#26`, `#55` | `src-tauri/src/domain/` (`registro.rs`, `transiciones.rs`, `ventanillas.rs`) | `dominio_registro_consultas.rs`, `dominio_transiciones.rs`, `dominio_rf13_cv.rs`, [auditoria_seguridad.md](./auditoria_seguridad.md) |
| **`RNF-S02`** | Sin secretos, API keys, tokens ni rutas privadas en código, historial y `docs/`. | `#13`, `#14` / `#55`, PR de cierre de `#14` | Auditoría con `git grep`, `git ls-files`, `git log` y política ADA-08 | [auditoria_seguridad.md](./auditoria_seguridad.md) (sección 3) |
| **`RNF-S03`** | Funcionamiento local 100 % offline sin dependencias de red. | `#05-A`, `#13` / `#40`, `#55` | SQLite embebido + activos empaquetados + 0 peticiones externas en runtime | [auditoria_seguridad.md](./auditoria_seguridad.md) (sección 6: auditoría estática + 3 ciclos offline en binario nativo) |
| **`RNF-S04`** | Manejo seguro de entradas y consultas SQL parametrizadas. | `#03-B`, `#05-A`, `#06`, `#13` / `#23`, `#40`, `#29`, `#55` | Sanitización de IDs/parámetros y consultas parametrizadas de `rusqlite` (0 interpolación SQL) | `dominio_transiciones::flujo_conjunto_con_registro_de_3a_y_rechazo_de_entrada_malformada_rnf_s04`, `comandos::tests::parsear_ventanilla_*`, [auditoria_seguridad.md](./auditoria_seguridad.md) |
| **`RNF-M01`** | Separación de responsabilidades (dominio verificable sin UI ni almacenamiento). | `#03-A`, `#03-B`, `#04` / `#22`, `#25`, `#26` | Módulo puro `src-tauri/src/domain/` desacoplado de Tauri y SQLite | `cargo test --test dominio_registro_consultas --test dominio_transiciones --test dominio_rf13_cv` |
| **`RNF-M02`** | Estándar de codificación y legibilidad verificado automáticamente. | `#01` / `#19` + todos los PRs | ESLint, Prettier, `rustfmt`, `clippy -D warnings` y CI en `.github/workflows/ci.yml` | Jobs `frontend` y `rust` en verde en CI |
| **`RNF-M03`** | Pruebas automatizadas ejecutables por instrucciones documentadas. | `#01`–`#14` / `#19`–`#55` | 84 tests Rust (88 con `test-fault-injection`), 79 tests Vitest, 3 specs E2E WebdriverIO | [README.md](../README.md) (sección 6) y [entorno_e2e.md](./entorno_e2e.md) |
| **`RNF-M04`** | Documentación mínima (`README.md` y decisiones técnicas no evidentes). | `#01`, `#02`, `#14` / `#19`, `#21`, PR de cierre de `#14` | `README.md`, `docs/contrato_base.md`, `docs/esquema_bd.md`, `docs/extensiones_ers.md` | [README.md](../README.md) (secciones 3–9) |
| **`RNF-M05`** | Revisión final de oportunidades reales de mejora v1.0. | `#14` / PR de cierre de `#14` | Revisión conjunta sobre código real v1.0 | [revision_final.md](./revision_final.md) (sección 1) |
| **`RNF-R01`** | Recuperación íntegra tras reinicio normal (incluyendo turnos `En atención`). | `#05-A`, `#05-B`, `#11`, `#13` / `#40`, `#41`, `#48`, `#55` | SQLite WAL + hidratación en `iniciar_sgt_en_ruta` | `repositorio_sqlite.rs`, `resiliencia_sqlite::cv07_*`, prueba manual offline en [auditoria_seguridad.md](./auditoria_seguridad.md) |
| **`RNF-R02`** | Integridad de datos y cola ante operaciones rechazadas. | `#03-B`, `#04`, `#06` / `#23`, `#26`, `#29` | Patrón borrador en `Sgt::ejecutar` y validaciones previas sin mutación | `comandos::tests::rechazo_del_dominio_no_llama_al_repositorio_ni_emite`, `dominio_rf13_cv::cv02_*`, `cv06_*` |
| **`RNF-P01`** | Respuesta interactiva `≤ 2 s` con 200 turnos almacenados. | `#07-B` (GH `#17`) / `#46` | Consultas indexadas y SQLite WAL en disco | `benchmark_200_turnos::rnf_p01_*` (`1.448 ms` máx. en operaciones interactivas; ver [benchmark_rendimiento.md](./benchmark_rendimiento.md)) |

---

## 5. Restricciones de Diseño y Operación (`RC-01`–`RC-07`)

| ID | Restricción (`ERS-SGT-001`) | Issue(s) / PR(s) | Evidencia de cumplimiento |
| :--- | :--- | :--- | :--- |
| **`RC-01`** | Libre elección de lenguaje, framework e interfaz. | `#01` / `#19` | Stack Tauri v2 + Rust + React + TypeScript + SQLite documentado en [README.md](../README.md) y [extensiones_ers.md](./extensiones_ers.md). |
| **`RC-02`** | Un único operador local y una sola instancia funcional. | `#06`, `#07-A`, `#13` / `#27`, `#29`, `#55` | Proceso local único, ventana `cajero` singleton, 0 red externa ([extensiones_ers.md](./extensiones_ers.md), [auditoria_seguridad.md](./auditoria_seguridad.md)). |
| **`RC-03`** | Tres ventanillas predefinidas (`V01`–`V03`). | `#02`, `#04`, `#05-A` / `#20`, `#21`, `#26` | `enum VentanillaId` con solo `V01`, `V02`, `V03`, siembra fija en `001_initial.sql` y rechazo de otros IDs al cargar desde SQLite ([extensiones_ers.md](./extensiones_ers.md)). |
| **`RC-04`** | Persistencia local sin servidor externo. | `#05-A`, `#13` / `#20`, `#40`, `#55` | SQLite embebido (`rusqlite` `bundled`) en `sgt.db` local ([esquema_bd.md](./esquema_bd.md)). |
| **`RC-05`** | Sin autenticación, roles ni datos personales. | `#08-B`, `#09`, `#10` / `#43`, `#47` | Sin login ni captura de datos personales ([extensiones_ers.md](./extensiones_ers.md)). |
| **`RC-06`** | Sin obligación de refactorizar; revisión final de oportunidades. | `#14` / PR de cierre de `#14` | Hallazgos registrados para post-v1.0 en [revision_final.md](./revision_final.md). |
| **`RC-07`** | Ejecutable y verificable solo con lo declarado en documentación. | `#12`, `#14` / `#53`, PR de cierre de `#14` | Guía paso a paso verificada en [README.md](../README.md) y [entorno_e2e.md](./entorno_e2e.md). |

---

## 6. Casos de Verificación de Referencia (`CV-01`–`CV-10`)

| Caso | Requisitos asociados | Pruebas automatizadas exactas | Comando de ejecución | Resultado |
| :--- | :--- | :--- | :--- | :---: |
| **`CV-01`** | `RF-01`–`RF-04`, `RN-01`, `RN-02` | `dominio_rf13_cv::cv01_asignar_v02_y_luego_v01_respeta_fifo`, `dominio_transiciones::cv01_asignar_siguiente_respeta_orden_fifo_por_secuencia_en_cualquier_ventanilla` | `cargo test --manifest-path src-tauri/Cargo.toml cv01` | Pasa |
| **`CV-02`** | `RF-05`, `RN-04`, `RNF-R02` | `dominio_rf13_cv::cv02_asignar_en_ventanilla_ocupada_se_rechaza_sin_cambios`, `dominio_transiciones::cv02_y_rf13_asignar_rechaza_ventanilla_ocupada_inhabilitada_y_fila_vacia_sin_mutar` | `cargo test --manifest-path src-tauri/Cargo.toml cv02` | Pasa |
| **`CV-03`** | `RF-05`, `RN-03`, `RN-04`, `RN-05` | `dominio_rf13_cv::cv03_con_tres_ventanillas_ocupadas_no_hay_cuarta_atencion`, `dominio_transiciones::cv03_con_tres_ventanillas_ocupadas_no_permite_cuarta_atencion_y_conserva_fila` | `cargo test --manifest-path src-tauri/Cargo.toml cv03` | Pasa |
| **`CV-04`** | `RF-04`, `RF-06`, `RN-08` | `dominio_rf13_cv::cv04_finalizar_v02_libera_y_toma_el_siguiente`, `dominio_transiciones::cv04_y_rf07_*`, `e2e/specs/atencion-completa.e2e.mjs` | `cargo test --manifest-path src-tauri/Cargo.toml cv04` / `pnpm test:e2e` | Pasa |
| **`CV-05`** | `RF-08`, `RN-07`, `RN-09` | `dominio_rf13_cv::cv05_cancelar_t2_en_espera_y_la_asignacion_lo_omite`, `dominio_transiciones::cv05_*`, `e2e/specs/cancelacion-confirmacion.e2e.mjs` | `cargo test --manifest-path src-tauri/Cargo.toml cv05` / `pnpm test:e2e` | Pasa |
| **`CV-06`** | `RF-09`, `RN-07`, `RNF-R02` | `dominio_rf13_cv::cv06_cancelar_turno_no_en_espera_o_id_invalido_se_rechaza_sin_cambios`, `dominio_transiciones::cv06_y_rf09_*` | `cargo test --manifest-path src-tauri/Cargo.toml cv06` | Pasa |
| **`CV-07`** | `RF-11`, `RD-01`, `RNF-R01` | `resiliencia_sqlite::cv07_recuperacion_wal_real_tras_cierre_abrupto_con_frames_pendientes`, `repositorio_sqlite::registro_asignacion_finalizacion_cancelacion_y_ventanillas_persisten_exactos` | `cargo test --manifest-path src-tauri/Cargo.toml cv07` | Pasa |
| **`CV-08`** | `RF-02`, `RF-11`, `RN-02` | `resiliencia_sqlite::cv08_reinicios_limpios_y_abruptos_con_huecos_no_reutilizan_secuencias`, `repositorio_sqlite::reinicio_no_reutiliza_secuencias_*` | `cargo test --manifest-path src-tauri/Cargo.toml cv08` | Pasa |
| **`CV-09`** | `RF-12`, `RD-02` | `resiliencia_sqlite::cv09_fallo_despues_de_turnos_*`, `cv09_fallo_despues_de_ventanillas_*`, `cv09_fallo_antes_de_commit_*`, `comandos_sqlite::fallo_de_escritura_*` | `cargo test --manifest-path src-tauri/Cargo.toml --features test-fault-injection cv09` | Pasa |
| **`CV-10`** | `RF-10`, `RN-09` | `dominio_rf13_cv::cv10_historial_conserva_atendidos_y_cancelados`, `src/pages/VentanillaPage.test.tsx`, `e2e/specs/atencion-completa.e2e.mjs`, `e2e/specs/cancelacion-confirmacion.e2e.mjs` | `cargo test --manifest-path src-tauri/Cargo.toml cv10` / `pnpm test` | Pasa |

> **Nota sobre los comandos:** `cargo test … cvXX` filtra por nombre y ejecuta solo las pruebas cuyo nombre contiene `cvXX` (verificado: 1 a 3 pruebas por caso, todas en verde). Las demás pruebas listadas en la fila (de `repositorio_sqlite`, `comandos_sqlite`, Vitest o E2E) se ejecutan con la suite completa: `cargo test --manifest-path src-tauri/Cargo.toml --features test-fault-injection`, `pnpm test` y `pnpm test:e2e`.

---

## 7. Índice maestro de Issues y Pull Requests integrados en `main`

| Issue (Plan / GH) | Rama | PR en `main` | Fecha de merge | Alcance / Requisitos cubiertos |
| :--- | :--- | :---: | :--- | :--- |
| `#01` (GH `#3`) | `3-configurar-entorno-estándar-ada-08-...` | `#19` | 2026-11-23 | Setup ADA-08, linters, Vitest, `ci.yml`, `cd.yml`, plantilla PR (`RNF-M02`) |
| GH `#18` (esquema SQLite inicial) | `18-definir-el-esquema-de-la-base-de-datos-en-sqlite` | `#20` | 2026-11-23 | Esquema SQLite inicial `001_initial.sql`, `db.rs` y pruebas (`RD-01`, `RN-03`–`RN-05`, `RF-13`) |
| `#02` (GH `#8`; sub-issues `#4`, `#5`) | `feature/2-contrato-rust-mock-ts` | `#21` | 2026-11-25 | Contrato JSON Rust/TS, fixtures compartidos y `mockSgtClient` (`RNF-U02`, `RNF-M01`) |
| `#03-A`, `#03-B`, `#03` (GH `#7`, `#9`, `#6`) | `feature/3a-*`, `feature/3b-*`, `feature/3-dominio-fifo-turnos` | `#22`–`#25` | 2026-11-25 | Dominio puro FIFO, consultas y máquina de estados (`RF-01`–`RF-10`, `RN-01`–`RN-10`) |
| `#04` (GH `#10`) | `feature/4-dominio-rf13-tests-cv` | `#26` | 2026-11-25 | Regla `RF-13` y suite `CV-01`–`CV-06`, `CV-10` |
| `#07-A` (GH `#16`) | `feature/7a-multiventana-webview` | `#27` | 2026-11-25 | Comando `abrir_ventana` y sincronización multiventana (`RC-02`, `RI-02`) |
| `#05-A` (GH `#12`) | `feature/5a-sqlite-esquema-transacciones` | `#40` | 2026-11-26 | `RepositorioSqlite` transaccional y pruebas en disco (`RF-11`, `RD-01`, `RD-02`) |
| `#05-B` (GH `#13`) | `feature/5b-sqlite-corrupcion-tests-cv` | `#41` | 2026-11-26 | Detección `RD-03` y suite de resiliencia `CV-07`–`CV-09` (`RNF-R01`) |
| `#06` (GH `#14`) | `feature/6-ipc-commands-eventos`, `feature/6-pruebas-ipc-sqlite` | `#29`, `#45` | 2026-11-26 | Comandos IPC Tauri, coordinador `Sgt`, eventos y pruebas SQLite (`RF-12`, `RD-02`) |
| `#08-A`, `#08-B`, `#08` (GH `#38`, `#39`, `#28`) | `feature/8a-*`, `feature/8b-*`, `feature/8-frontend-base-shared` | `#42`–`#44` | 2026-11-26 | `SgtProvider`, `useSgt`, componentes base accesibles y manejo `BASE_DATOS_CORRUPTA` (`RI-01`–`RI-03`, `RNF-U02`–`U04`) |
| `#07-B` (GH `#17`) | `feature/7b-benchmark-200-turnos` | `#46` | 2026-11-26 | Benchmark automatizado 200 turnos en SQLite (`RNF-P01`, `1.448 ms` máx.) |
| `#09`, `#10` (GH `#30`, `#31`) | `feature/9-vista-cajero`, `feature/10-vista-cliente`, `refactor/31-acordeon-nativo` | `#47`, `#49` | 2026-11-28 | Vista Cajero + Historial y Vista Cliente + sala de espera (`RF-01`–`RF-10`, `RF-13`, `RI-01`–`RI-03`) |
| `#11` (GH `#32`) | `32-issue-11-integrar-frontend-con-backend-tauri-real-...` | `#48` | 2026-11-28 | Integración `tauriSgtClient` con backend real Tauri + SQLite (`RI-02`, `RF-01`–`RF-13`) |
| `#12-A`, `#12-B`, `#12` (GH `#33`–`#35`) | `feature/12a-*`, `feature/12b-*`, `feature/12-pruebas-e2e-wdio` | `#50`, `#51`, `#53` | 2026-11-29 / 30 | Entorno E2E WebdriverIO + `tauri-driver`, 3 specs críticos y job `e2e` en CI (`RNF-U01`, `RNF-U04`, `CV-04`, `CV-05`, `CV-10`) |
| `#13` (GH `#36`) | `feature/13-auditoria-seguridad` | `#55` | 2026-11-30 | Job `security` (`pnpm audit`, `cargo audit`), parcheo de 3 CVEs Rust, `cargo doc` y prueba offline (`RNF-S01`–`S04`, `RD-01`) |
| `#14` (GH `#37`) | `docs/14-documentacion-trazabilidad` | *(PR de cierre)* | *(En curso)* | `README.md`, `extensiones_ers.md`, `trazabilidad.md` y `revision_final.md` (`RNF-M04`, `RNF-M05`, `RC-06`, `RC-07`, ADA-08) |

> Los PRs `#24`, `#42`, `#43`, `#50` y `#51` se integraron primero en ramas intermedias (`feature/3-dominio-fifo-turnos`, `feature/8-frontend-base-shared` y `feature/12-pruebas-e2e-wdio`) y llegaron a `main` mediante los PRs `#25`, `#44` y `#53`.

### 7.1 Commits integrados directamente en `main` (sin PR)

| Commit | Fecha | Autor | Cambio | Requisitos / Issue |
| :--- | :--- | :--- | :--- | :--- |
| `8f83b5e` | 2026-11-28 | Gael Ayuso | Activa el modo WAL en la migración inicial. | `RNF-R01`, `CV-07` |
| `92494ea` | 2026-11-28 | Diego Gervacio | *Hotfix:* el mismo turno usa el mismo personaje en Vista Cliente y Vista Cajero. | `#30`, `RI-02` |
| `bc7be5b` | 2026-11-28 | Diego Gervacio | Pantalla de carga con el logo de SGT al iniciar la aplicación (solo en la ventana principal). | `#31` |
| `4c17a3f` | 2026-11-28 | Gael Ayuso | Turnos activos en acordeón en Vista Cliente; refinado después por el PR `#49`. | `#31` |
