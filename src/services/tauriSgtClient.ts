import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { EstadoSistema } from "../types/sgt";
import { EVENTO_ESTADO_ACTUALIZADO } from "./sgtClient";
import type { SgtClient } from "./sgtClient";

/**
 * Implementa el contrato {@link SgtClient} en las ventanas de Tauri.
 * Envía las operaciones a los comandos IPC de Rust y propaga sus respuestas
 * y errores al frontend. Los argumentos IPC usan camelCase.
 */
export const tauriSgtClient: SgtClient = {
  obtener_estado: () => invoke("obtener_estado"),
  registrar_turno: () => invoke("registrar_turno"),
  asignar_siguiente: (args) => invoke("asignar_siguiente", args),
  finalizar_atencion: (args) => invoke("finalizar_atencion", args),
  cancelar_turno: (args) => invoke("cancelar_turno", args),
  cambiar_estado_ventanilla: (args) => invoke("cambiar_estado_ventanilla", args),
  abrir_ventana: (args) => invoke("abrir_ventana", args),

  /**
   * Entrega el estado completo que difunde el backend tras cada cambio confirmado.
   * La carga inicial se obtiene por separado con `obtener_estado`.
   * La función devuelta deja de entregar eventos de inmediato y solicita
   * la baja a Tauri una sola vez, aunque se llame varias veces.
   */
  async escuchar_estado(listener) {
    let activa = true;
    const desuscribir = await listen<EstadoSistema>(EVENTO_ESTADO_ACTUALIZADO, ({ payload }) => {
      if (activa) listener(payload);
    });

    return () => {
      if (!activa) return;
      activa = false;
      // El SDK realiza la baja de forma asíncrona, incluso durante el cierre del WebView.
      void Promise.resolve(desuscribir()).catch((error: unknown) => {
        console.error("No se pudo desuscribir del estado del SGT.", error);
      });
    };
  },
};
