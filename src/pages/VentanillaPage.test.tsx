import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { createMockSgtClient } from "../services/mockSgtClient";
import { fraseDeTurno } from "./conversaciones";
import { VentanillaPage } from "./VentanillaPage";
import { SgtProvider } from "../state/SgtProvider";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function crearClienteDeterminista() {
  let segundos = 0;
  return createMockSgtClient({
    now: () => {
      segundos += 15;
      return new Date(Date.UTC(2026, 10, 27, 15, 0, segundos));
    },
  });
}

describe("VentanillaPage — Vista Cajero (#09)", () => {
  it("renderiza las 3 ventanillas V01–V03 libres, controles exactos del contrato y cola vacía inicial", async () => {
    const client = crearClienteDeterminista();
    render(
      <SgtProvider client={client}>
        <VentanillaPage />
      </SgtProvider>,
    );

    await waitFor(() => expect(screen.getByRole("heading", { name: "Vista Cajero" })).toBeTruthy());

    for (const id of ["V01", "V02", "V03"] as const) {
      const caseta = screen.getByTestId(`selector-ventanilla-${id}`);
      expect(within(caseta).getByText(id)).toBeTruthy();
      expect(within(caseta).getByText("Libre")).toBeTruthy();
    }

    expect(screen.getByRole("button", { name: "Asignar siguiente" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.getByRole("button", { name: "Finalizar" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Inhabilitar" })).toHaveProperty("disabled", false);
    expect(screen.getByRole("button", { name: "Cancelar" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("tab", { name: "Historial" })).toBeTruthy();
    expect(screen.getByTestId("cola-fifo-vacia")).toBeTruthy();
  });

  it("recibe los turnos sacados en la Vista Cliente, alterna V01–V03, asigna en orden estricto FIFO y finaliza atención (CV-01, CV-04)", async () => {
    const client = crearClienteDeterminista();
    render(<App client={client} initialSearch="?vista=cajero" />);

    await waitFor(() => expect(screen.getByRole("heading", { name: "Vista Cajero" })).toBeTruthy());

    // El cajero no registra turnos: llegan desde la Vista Cliente ("Sacar turno").
    expect(screen.queryByRole("button", { name: "Registrar turno" })).toBeNull();
    await act(async () => {
      await client.registrar_turno(); // T-0001
      await client.registrar_turno(); // T-0002
      await client.registrar_turno(); // T-0003
    });
    await waitFor(() => expect(screen.getByText("T-0003")).toBeTruthy());

    const listaFifo = screen.getByTestId("lista-fila-fifo");
    const itemsFifo = within(listaFifo).getAllByRole("listitem");
    expect(itemsFifo).toHaveLength(3);
    expect(itemsFifo[0].textContent).toContain("T-0001");
    expect(itemsFifo[1].textContent).toContain("T-0002");
    expect(itemsFifo[2].textContent).toContain("T-0003");

    // CV-01: Seleccionar V02 y asignar -> T-0001 entra a V02
    fireEvent.click(screen.getByTestId("selector-ventanilla-V02"));
    fireEvent.click(screen.getByRole("button", { name: "Asignar siguiente" }));

    await waitFor(() => {
      const casetaV02 = screen.getByTestId("selector-ventanilla-V02");
      expect(casetaV02.textContent).toContain("Ocupado");
      expect(casetaV02.textContent).toContain("T-0001");
    });

    // Seleccionar V01 y asignar -> T-0002 entra a V01; T-0003 permanece en espera
    fireEvent.click(screen.getByTestId("selector-ventanilla-V01"));
    fireEvent.click(screen.getByRole("button", { name: "Asignar siguiente" }));

    await waitFor(() => {
      const casetaV01 = screen.getByTestId("selector-ventanilla-V01");
      expect(casetaV01.textContent).toContain("Ocupado");
      expect(casetaV01.textContent).toContain("T-0002");
    });

    expect(within(screen.getByTestId("lista-fila-fifo")).getAllByRole("listitem")).toHaveLength(1);

    // CV-04: Regresar a V02, finalizar T-0001 y volver a asignar -> toma T-0003
    fireEvent.click(screen.getByTestId("selector-ventanilla-V02"));
    fireEvent.click(screen.getByRole("button", { name: "Finalizar" }));

    await waitFor(() => {
      const casetaV02 = screen.getByTestId("selector-ventanilla-V02");
      expect(casetaV02.textContent).toContain("Libre");
    });

    fireEvent.click(screen.getByRole("button", { name: "Asignar siguiente" }));
    await waitFor(() => {
      const casetaV02 = screen.getByTestId("selector-ventanilla-V02");
      expect(casetaV02.textContent).toContain("T-0003");
    });
  });

  it("aplica restricciones RF-13: permite inhabilitar hasta 2 cajas, bloquea la 3ra activa y bloquea inhabilitar caja ocupada", async () => {
    const client = crearClienteDeterminista();
    await client.registrar_turno();

    render(
      <SgtProvider client={client}>
        <VentanillaPage />
      </SgtProvider>,
    );

    await waitFor(() => expect(screen.getByText("T-0001")).toBeTruthy());

    // Inhabilitar V01
    fireEvent.click(screen.getByRole("button", { name: "Inhabilitar" }));
    await waitFor(() => {
      expect(screen.getByTestId("selector-ventanilla-V01").textContent).toContain("Inhabilitado");
      expect(screen.getByRole("button", { name: "Habilitar" })).toBeTruthy();
    });

    // Inhabilitar V02
    fireEvent.click(screen.getByTestId("selector-ventanilla-V02"));
    fireEvent.click(screen.getByRole("button", { name: "Inhabilitar" }));
    await waitFor(() => {
      expect(screen.getByTestId("selector-ventanilla-V02").textContent).toContain("Inhabilitado");
    });

    // En V03 (última activa), el botón Inhabilitar debe estar deshabilitado con aviso RF-13
    fireEvent.click(screen.getByTestId("selector-ventanilla-V03"));
    expect(screen.getByRole("button", { name: "Inhabilitar" })).toHaveProperty("disabled", true);
    expect(screen.getByTestId("aviso-restriccion-rf13").textContent).toContain("RF-13");

    // Rehabilitar V02 y ocupar V03 -> V03 tampoco puede inhabilitarse por estar ocupada
    fireEvent.click(screen.getByTestId("selector-ventanilla-V02"));
    fireEvent.click(screen.getByRole("button", { name: "Habilitar" }));
    await waitFor(() => {
      expect(screen.getByTestId("selector-ventanilla-V02").textContent).toContain("Libre");
    });

    fireEvent.click(screen.getByTestId("selector-ventanilla-V03"));
    fireEvent.click(screen.getByRole("button", { name: "Asignar siguiente" }));
    await waitFor(() => {
      expect(screen.getByTestId("selector-ventanilla-V03").textContent).toContain("Ocupado");
    });

    expect(screen.getByRole("button", { name: "Inhabilitar" })).toHaveProperty("disabled", true);
    expect(screen.getByTestId("aviso-restriccion-rf13").textContent).toContain("T-0001");
  });

  it("exige confirmación explícita antes de cancelar por ID: rechazar no cancela y confirmar pasa a CANCELADO (RNF-U04, CV-05)", async () => {
    const client = crearClienteDeterminista();
    await client.registrar_turno(); // T-0001
    await client.registrar_turno(); // T-0002
    const spyCancelar = vi.spyOn(client, "cancelar_turno");

    render(<App client={client} initialSearch="?vista=cajero" />);

    await waitFor(() => expect(screen.getByText("T-0002")).toBeTruthy());

    // Usar botón rápido "Usar ID" del segundo turno o escribir manualmente
    fireEvent.click(screen.getByRole("button", { name: "Cargar T-0002 para cancelar" }));
    const inputId = screen.getByLabelText("ID del turno a cancelar") as HTMLInputElement;
    expect(inputId.value).toBe("T-0002");

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    const dialogo = screen.getByRole("dialog");
    expect(dialogo.textContent).toContain("T-0002");

    // Rechazar con "Volver" -> no debe invocar cancelar_turno (RNF-U04)
    fireEvent.click(within(dialogo).getByRole("button", { name: "Volver" }));
    expect(spyCancelar).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(within(screen.getByTestId("lista-fila-fifo")).getAllByRole("listitem")).toHaveLength(2);

    // Volver a abrir y confirmar -> cancela T-0002 y lo retira de la fila FIFO (CV-05)
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Confirmar cancelación" }),
    );

    await waitFor(() => expect(spyCancelar).toHaveBeenCalledWith({ turnoId: "T-0002" }));
    await waitFor(() =>
      expect(within(screen.getByTestId("lista-fila-fifo")).getAllByRole("listitem")).toHaveLength(
        1,
      ),
    );
  });

  it("muestra en la pestaña Historial todos los turnos en los 4 estados y permite filtrarlos (RF-10, CV-10)", async () => {
    const client = crearClienteDeterminista();
    // Preparar 4 turnos: T-0001 ATENDIDO, T-0002 CANCELADO, T-0003 EN_ATENCION, T-0004 EN_ESPERA
    await client.registrar_turno();
    await client.registrar_turno();
    await client.registrar_turno();
    await client.registrar_turno();
    await client.asignar_siguiente({ ventanillaId: "V01" });
    await client.finalizar_atencion({ ventanillaId: "V01" });
    await client.cancelar_turno({ turnoId: "T-0002" });
    await client.asignar_siguiente({ ventanillaId: "V02" });

    render(
      <SgtProvider client={client}>
        <VentanillaPage />
      </SgtProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("metrica-total-historial").textContent).toBe("4"),
    );

    fireEvent.click(screen.getByRole("tab", { name: "Historial" }));

    const tabla = screen.getByTestId("tabla-historial");
    expect(within(tabla).getByTestId("fila-historial-T-0001").textContent).toContain("Atendido");
    expect(within(tabla).getByTestId("fila-historial-T-0001").textContent).toContain("V01");

    expect(within(tabla).getByTestId("fila-historial-T-0002").textContent).toContain("Cancelado");
    expect(within(tabla).getByTestId("fila-historial-T-0002").textContent).toContain("—");

    expect(within(tabla).getByTestId("fila-historial-T-0003").textContent).toContain("En atención");
    expect(within(tabla).getByTestId("fila-historial-T-0003").textContent).toContain("V02");

    expect(within(tabla).getByTestId("fila-historial-T-0004").textContent).toContain("En espera");

    // Filtrar solo Cancelado
    const barraFiltros = screen.getByRole("group", { name: "Filtrar historial por estado" });
    fireEvent.click(within(barraFiltros).getByRole("button", { name: "Cancelado" }));
    expect(within(screen.getByTestId("tabla-historial")).getAllByRole("row")).toHaveLength(2); // cabecera + T-0002
  });

  it("activa el estado de cursor de edición/acción al enfocar el campo de ID o abrir confirmación", async () => {
    const client = crearClienteDeterminista();
    await client.registrar_turno();

    render(
      <SgtProvider client={client}>
        <VentanillaPage />
      </SgtProvider>,
    );

    await waitFor(() => expect(screen.getByText("T-0001")).toBeTruthy());

    const raiz = screen.getByTestId("vista-cajero-raiz");
    const inputId = screen.getByLabelText("ID del turno a cancelar");

    expect(raiz.className).not.toContain("sgt-cajero--editando");

    fireEvent.focus(inputId);
    expect(raiz.className).toContain("sgt-cajero--editando");

    fireEvent.blur(inputId);
    expect(raiz.className).not.toContain("sgt-cajero--editando");
  });

  it("impide cuarta atención simultánea (CV-03) y reporta errores al cancelar turnos en atención o inexistentes sin corromper estado (CV-06)", async () => {
    const client = crearClienteDeterminista();
    await client.registrar_turno(); // T-0001
    await client.registrar_turno(); // T-0002
    await client.registrar_turno(); // T-0003
    await client.registrar_turno(); // T-0004

    render(<App client={client} initialSearch="?vista=cajero" />);
    await waitFor(() => expect(screen.getByText("T-0004")).toBeTruthy());

    // Ocupar V01, V02 y V03
    for (const id of ["V01", "V02", "V03"] as const) {
      fireEvent.click(screen.getByTestId(`selector-ventanilla-${id}`));
      fireEvent.click(screen.getByRole("button", { name: "Asignar siguiente" }));
      await waitFor(() =>
        expect(screen.getByTestId(`selector-ventanilla-${id}`).textContent).toContain("Ocupado"),
      );
    }

    // CV-03: Con las 3 cajas ocupadas y T-0004 en espera, ninguna caja permite otra asignación
    for (const id of ["V01", "V02", "V03"] as const) {
      fireEvent.click(screen.getByTestId(`selector-ventanilla-${id}`));
      expect(screen.getByRole("button", { name: "Asignar siguiente" })).toHaveProperty(
        "disabled",
        true,
      );
    }

    // CV-06: Intentar cancelar T-0001 (actualmente EN_ATENCION en V01) -> muestra error con ID y código
    const inputId = screen.getByLabelText("ID del turno a cancelar") as HTMLInputElement;
    fireEvent.change(inputId, { target: { value: "T-0001" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Confirmar cancelación" }),
    );

    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(screen.getByTestId("notificacion-codigo").textContent).toContain(
      "ESTADO_TURNO_INVALIDO",
    );
    expect(screen.getByTestId("notificacion-recurso-id").textContent).toContain("T-0001");
    // El input conserva el texto para permitir corrección y V01 sigue atendiendo T-0001
    expect(inputId.value).toBe("T-0001");
    expect(screen.getByTestId("selector-ventanilla-V01").textContent).toContain("T-0001");
  });

  it("el cliente en cabina dice su frase; Aprobado y No aprobado sellan y finalizan la atención", async () => {
    const client = crearClienteDeterminista();
    const spyFinalizar = vi.spyOn(client, "finalizar_atencion");
    const spyCancelar = vi.spyOn(client, "cancelar_turno");
    render(<App client={client} initialSearch="?vista=cajero" />);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Vista Cajero" })).toBeTruthy());

    // Sin cliente en cabina no hay diálogo ni se puede sellar.
    expect(screen.queryByTestId("dialogo-cliente")).toBeNull();
    expect(screen.getByRole("button", { name: "Aprobado" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "No aprobado" }).hasAttribute("disabled")).toBe(true);

    await act(async () => {
      await client.registrar_turno(); // T-0001
      await client.registrar_turno(); // T-0002
    });
    fireEvent.click(screen.getByTestId("selector-ventanilla-V01"));
    fireEvent.click(screen.getByRole("button", { name: "Asignar siguiente" }));

    const dialogo = await screen.findByTestId("dialogo-cliente");
    expect(dialogo.textContent).toContain("T-0001 dice:");
    expect(dialogo.textContent).toContain(fraseDeTurno(1));

    // Aprobado: cae el sello, se bloquea volver a finalizar y luego T-0001 queda ATENDIDO.
    fireEvent.click(screen.getByRole("button", { name: "Aprobado" }));
    expect(screen.getByTestId("sello-veredicto").textContent).toBe("APROBADO");
    expect(screen.getByRole("button", { name: "Finalizar" }).hasAttribute("disabled")).toBe(true);
    await waitFor(() => expect(screen.queryByTestId("sello-veredicto")).toBeNull());
    expect(spyFinalizar).toHaveBeenCalledWith({ ventanillaId: "V01" });

    // No aprobado: también finaliza (un turno en atención no se puede cancelar, CV-06).
    fireEvent.click(screen.getByRole("button", { name: "Asignar siguiente" }));
    await waitFor(() =>
      expect(screen.getByTestId("dialogo-cliente").textContent).toContain("T-0002"),
    );
    fireEvent.click(screen.getByRole("button", { name: "No aprobado" }));
    expect(screen.getByTestId("sello-veredicto").textContent).toBe("NO APROBADO");
    await waitFor(() => expect(screen.queryByTestId("sello-veredicto")).toBeNull());
    expect(spyFinalizar).toHaveBeenCalledTimes(2);
    expect(spyCancelar).not.toHaveBeenCalled();

    // El historial muestra los estados del contrato, sin columna de sello.
    fireEvent.click(screen.getByRole("tab", { name: "Historial" }));
    for (const id of ["T-0001", "T-0002"]) {
      const fila = screen.getByTestId(`fila-historial-${id}`);
      expect(fila.textContent).toContain("Atendido");
      expect(fila.textContent).not.toContain("APROBADO");
    }
  });
});
