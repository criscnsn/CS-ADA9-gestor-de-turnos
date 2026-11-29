import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EstadoSistema } from "../types/sgt";
import { tauriSgtClient } from "./tauriSgtClient";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn() }));

/**
 * Verifica el contrato IPC y el ciclo de la suscripción con dobles de `invoke`
 * y `listen`, sin iniciar Tauri ni abrir SQLite.
 */
describe("tauriSgtClient", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("usa los nombres y argumentos del contrato IPC", async () => {
    await tauriSgtClient.obtener_estado();
    await tauriSgtClient.registrar_turno();
    await tauriSgtClient.asignar_siguiente({ ventanillaId: "V01" });
    await tauriSgtClient.finalizar_atencion({ ventanillaId: "V02" });
    await tauriSgtClient.cancelar_turno({ turnoId: "T-0003" });
    await tauriSgtClient.cambiar_estado_ventanilla({ ventanillaId: "V03", habilitada: false });
    await tauriSgtClient.abrir_ventana({ vista: "cliente" });

    expect(vi.mocked(invoke).mock.calls).toEqual([
      ["obtener_estado"],
      ["registrar_turno"],
      ["asignar_siguiente", { ventanillaId: "V01" }],
      ["finalizar_atencion", { ventanillaId: "V02" }],
      ["cancelar_turno", { turnoId: "T-0003" }],
      ["cambiar_estado_ventanilla", { ventanillaId: "V03", habilitada: false }],
      ["abrir_ventana", { vista: "cliente" }],
    ]);
  });

  it("entrega el snapshot y desuscribe una sola vez", async () => {
    const estado: EstadoSistema = {
      ventanillas: [
        { id: "V01", habilitada: true, turnoActualId: null },
        { id: "V02", habilitada: true, turnoActualId: null },
        { id: "V03", habilitada: false, turnoActualId: null },
      ],
      filaEspera: [],
      historial: [],
    };
    const liberar = vi.fn(async () => {});
    const escuchar = vi.mocked(listen<EstadoSistema>);
    escuchar.mockResolvedValue(liberar);
    const recibirEstado = vi.fn();
    const desuscribir = await tauriSgtClient.escuchar_estado(recibirEstado);

    const evento = "sgt://estado-actualizado";
    expect(escuchar).toHaveBeenCalledExactlyOnceWith(evento, expect.any(Function));
    const [, emitir] = escuchar.mock.calls[0];
    emitir({ event: evento, id: 1, payload: estado });
    desuscribir();
    desuscribir();
    // Simula un evento recibido mientras Tauri completa la baja asíncrona.
    emitir({ event: evento, id: 1, payload: estado });

    expect(recibirEstado).toHaveBeenCalledExactlyOnceWith(estado);
    expect(liberar).toHaveBeenCalledTimes(1);
  });
});
