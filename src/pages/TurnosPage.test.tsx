import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App, SALIDA_AVISO_MS } from "../App";
import { createMockSgtClient } from "../services/mockSgtClient";
import type { SgtClient } from "../services/sgtClient";
import { TIPOS_USUARIO, columnaEnFila, textoDelante, tipoUsuario } from "./salaEspera";
import { PINCELADA_MS } from "./TurnosPage";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Abre la Vista Cliente con `otros` turnos ya registrados por otros clientes. */
async function abrirVistaCliente(otros = 0): Promise<SgtClient> {
  const mock = createMockSgtClient();
  for (let i = 0; i < otros; i++) await mock.registrar_turno();
  render(<App client={mock} initialSearch="?vista=cliente" />);
  await screen.findByRole("heading", { name: "Vista Cliente" });
  return mock;
}

const panel = () => screen.getByRole("complementary", { name: "Tu turno" });

async function sacarTurno() {
  fireEvent.click(within(panel()).getByRole("button", { name: /Sacar (otro )?turno/ }));
  await within(panel()).findByText(/delante de ti|siguiente en la fila/);
}

/** Simula al cajero operando desde otra ventana (llega por el evento de estado). */
async function cajero(accion: () => Promise<unknown>) {
  await act(async () => {
    await accion();
  });
}

describe("TurnosPage — Vista Cliente (#10)", () => {
  it("sacar turno muestra el ID y que eres el siguiente", async () => {
    await abrirVistaCliente();

    await sacarTurno();

    expect(within(panel()).getByText("T-0001")).toBeTruthy();
    expect(within(panel()).getByText("Eres el siguiente en la fila")).toBeTruthy();
  });

  it("calcula cuántos turnos hay delante y marca tu lugar con texto, no solo color (RNF-U03)", async () => {
    await abrirVistaCliente(2);

    await sacarTurno();

    expect(within(panel()).getByText("Hay 2 personas delante de ti")).toBeTruthy();
    const fila = screen.getByRole("list", { name: "Fila de espera en orden de llegada" });
    const lugares = within(fila).getAllByRole("listitem");
    expect(lugares.map((lugar) => lugar.textContent)).toEqual([
      expect.stringContaining("1ºT-0001"),
      expect.stringContaining("2ºT-0002"),
      expect.stringContaining("3ºTÚT-0003"),
    ]);
    expect(lugares[2].getAttribute("aria-current")).toBe("true");
    expect(lugares[2].textContent).toContain("En espera");
  });

  it("al pasar a atención indica la ventanilla en la que te llaman", async () => {
    const mock = await abrirVistaCliente();
    await sacarTurno();

    await cajero(() => mock.asignar_siguiente({ ventanillaId: "V02" }));

    expect(await within(panel()).findByText("Pasa a la ventanilla")).toBeTruthy();
    expect(within(panel()).getByText("V02")).toBeTruthy();
    expect(within(panel()).getByText("En atención")).toBeTruthy();
    expect(screen.getByText("Atendiendo: T-0001").textContent).toContain("TÚ");
  });

  it("al finalizar la atención regresa a «Sacar turno» con el aviso de atendido", async () => {
    const mock = await abrirVistaCliente();
    await sacarTurno();
    await cajero(() => mock.asignar_siguiente({ ventanillaId: "V02" }));

    await cajero(() => mock.finalizar_atencion({ ventanillaId: "V02" }));

    expect(
      await within(panel()).findByText("Tu turno T-0001 fue atendido en la ventanilla V02."),
    ).toBeTruthy();
    expect(within(panel()).getByRole("button", { name: "Sacar turno" })).toBeTruthy();
  });

  it("cancelación confirmada: llama a cancelar_turno y regresa al inicio", async () => {
    const mock = await abrirVistaCliente();
    const spyCancelar = vi.spyOn(mock, "cancelar_turno");
    await sacarTurno();

    fireEvent.click(within(panel()).getByRole("button", { name: "Cancelar" }));
    const dialogo = screen.getByRole("dialog", { name: "¿Cancelar el turno T-0001?" });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Sí, cancelar" }));

    await waitFor(() => expect(spyCancelar).toHaveBeenCalledWith({ turnoId: "T-0001" }));
    expect(await within(panel()).findByText("Tu turno T-0001 fue cancelado.")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("con animaciones, cancela de inmediato y la pincelada cierra el modal con la pantalla cubierta", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
    try {
      const mock = await abrirVistaCliente();
      const spyCancelar = vi.spyOn(mock, "cancelar_turno");
      await sacarTurno();

      fireEvent.click(within(panel()).getByRole("button", { name: "Cancelar" }));
      fireEvent.click(screen.getByRole("button", { name: "Sí, cancelar" }));

      // La cancelación ya ocurrió y la pincelada tapa la pantalla; el modal sigue abierto.
      await waitFor(() => expect(spyCancelar).toHaveBeenCalledWith({ turnoId: "T-0001" }));
      expect(screen.getByTestId("pincelada").getAttribute("class")).toContain("--cubrir");
      expect(screen.getByRole("dialog")).toBeTruthy();

      // Con todo cubierto se cierra el modal y la pincelada se retira.
      await act(async () => vi.advanceTimersByTime(PINCELADA_MS));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(screen.getByTestId("pincelada").getAttribute("class")).toContain("--descubrir");
      expect(within(panel()).getByText("Tu turno T-0001 fue cancelado.")).toBeTruthy();

      await act(async () => vi.advanceTimersByTime(PINCELADA_MS));
      await waitFor(() => expect(screen.queryByTestId("pincelada")).toBeNull());
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it("con animaciones, el aviso se desliza al cerrarlo y se limpia al terminar la salida", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
    try {
      await abrirVistaCliente();
      await sacarTurno();
      const aviso = screen.getByText("Turno T-0001 registrado en la fila de espera.");

      fireEvent.click(screen.getByRole("button", { name: "Cerrar notificación" }));

      expect(aviso.closest(".sgt-aviso--saliendo")).not.toBeNull();
      await act(async () => vi.advanceTimersByTime(SALIDA_AVISO_MS));
      await waitFor(() =>
        expect(screen.queryByText("Turno T-0001 registrado en la fila de espera.")).toBeNull(),
      );
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it("el botón de sonido alterna el silencio de la música y lo recuerda", async () => {
    localStorage.removeItem("sgt-musica-silenciada");
    try {
      await abrirVistaCliente();
      const boton = screen.getByRole("button", { name: "Silenciar música" });
      expect(boton.getAttribute("aria-pressed")).toBe("false");

      fireEvent.click(boton);
      expect(boton.getAttribute("aria-pressed")).toBe("true");
      expect(localStorage.getItem("sgt-musica-silenciada")).toBe("1");

      fireEvent.click(boton);
      expect(boton.getAttribute("aria-pressed")).toBe("false");
      expect(localStorage.getItem("sgt-musica-silenciada")).toBe("0");
    } finally {
      localStorage.removeItem("sgt-musica-silenciada");
    }
  });

  it("cancelación rechazada: no llama a cancelar_turno y el turno sigue en espera", async () => {
    const mock = await abrirVistaCliente();
    const spyCancelar = vi.spyOn(mock, "cancelar_turno");
    await sacarTurno();

    fireEvent.click(within(panel()).getByRole("button", { name: "Cancelar" }));
    fireEvent.click(screen.getByRole("button", { name: "No, mantener turno" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(spyCancelar).not.toHaveBeenCalled();
    expect(within(panel()).getByText("Eres el siguiente en la fila")).toBeTruthy();
  });

  it("permite sacar otro turno sin perder el seguimiento del primero y abrir ambos en acordeón", async () => {
    await abrirVistaCliente();
    await sacarTurno();

    fireEvent.click(within(panel()).getByRole("button", { name: "Sacar otro turno" }));

    const resumenT2 = (await within(panel()).findByText("T-0002")).closest("summary")!;
    const resumenT1 = within(panel()).getByText("T-0001").closest("summary")!;
    const detalleT1 = resumenT1.closest("details")!;
    const detalleT2 = resumenT2.closest("details")!;

    expect(detalleT1.open).toBe(true);
    expect(detalleT2.open).toBe(false);
    // El texto del turno cerrado sigue en el DOM para búsqueda en página (Find in page).
    expect(within(detalleT2).getByText("Hay 1 persona delante de ti")).toBeTruthy();

    fireEvent.click(resumenT2);

    await waitFor(() => expect(detalleT2.open).toBe(true));
    // Al no ser exclusivo, abrir T-0002 conserva abierto T-0001 para poder compararlos.
    expect(detalleT1.open).toBe(true);
  });

  it("el acordeón mantiene el estado de cada turno al sacar nuevos y permite colapsarlos", async () => {
    await abrirVistaCliente();
    await sacarTurno();
    fireEvent.click(within(panel()).getByRole("button", { name: "Sacar otro turno" }));
    const resumenT2 = (await within(panel()).findByText("T-0002")).closest("summary")!;
    const detalleT1 = within(panel()).getByText("T-0001").closest("details")!;
    const detalleT2 = resumenT2.closest("details")!;

    // El usuario abre T-0002, cierra T-0001 y luego saca un tercer turno: conserva su elección.
    fireEvent.click(resumenT2);
    fireEvent.click(within(panel()).getByText("T-0001").closest("summary")!);
    await waitFor(() => {
      expect(detalleT2.open).toBe(true);
      expect(detalleT1.open).toBe(false);
    });

    fireEvent.click(within(panel()).getByRole("button", { name: "Sacar otro turno" }));
    const detalleT3 = (await within(panel()).findByText("T-0003"))
      .closest("summary")!
      .closest("details")!;

    expect(detalleT2.open).toBe(true);
    expect(detalleT1.open).toBe(false);
    expect(detalleT3.open).toBe(false);

    // Volver a pulsar el turno abierto lo colapsa sin abrir otro.
    fireEvent.click(resumenT2);
    await waitFor(() => expect(detalleT2.open).toBe(false));
    expect(detalleT1.open).toBe(false);
    expect(detalleT3.open).toBe(false);
  });

  it("si un turno en espera pasa a atención se expande y no se oculta aunque otro esté abierto", async () => {
    const mock = await abrirVistaCliente();
    await sacarTurno();
    fireEvent.click(within(panel()).getByRole("button", { name: "Sacar otro turno" }));
    const resumenT2 = (await within(panel()).findByText("T-0002")).closest("summary")!;
    const detalleT1 = within(panel()).getByText("T-0001").closest("details")!;
    const detalleT2 = resumenT2.closest("details")!;

    // Colapsa T-0001 y abre T-0002.
    fireEvent.click(within(panel()).getByText("T-0001").closest("summary")!);
    fireEvent.click(resumenT2);
    await waitFor(() => {
      expect(detalleT1.open).toBe(false);
      expect(detalleT2.open).toBe(true);
    });

    // Cuando T-0001 pasa a atención en V01, se expande automáticamente sin cerrar T-0002.
    await cajero(() => mock.asignar_siguiente({ ventanillaId: "V01" }));
    await waitFor(() => expect(detalleT1.open).toBe(true));
    expect(await within(detalleT1).findByText("Pasa a la ventanilla")).toBeTruthy();
    expect(within(detalleT1).getByText("V01")).toBeTruthy();
    expect(detalleT2.open).toBe(true);

    // Al cancelar T-0002, T-0001 permanece abierto en atención.
    fireEvent.click(within(detalleT2).getByRole("button", { name: "Cancelar" }));
    fireEvent.click(screen.getByRole("button", { name: "Sí, cancelar" }));

    expect(await within(panel()).findByText("Pasa a la ventanilla")).toBeTruthy();
    expect(within(panel()).getByText("V01")).toBeTruthy();
  });

  it("después de 9 lugares en la fila con postes, los siguientes esperan en sillas", async () => {
    await abrirVistaCliente(10);

    await sacarTurno();

    const fila = screen.getByRole("list", { name: "Fila de espera en orden de llegada" });
    expect(within(fila).getAllByRole("listitem")).toHaveLength(9);
    const sillas = screen.getByRole("list", { name: "Turnos sentados, después de la fila" });
    const sentados = within(sillas).getAllByRole("listitem");
    expect(sentados.map((s) => s.textContent)).toEqual([
      expect.stringContaining("10ºT-0010"),
      expect.stringContaining("11ºTÚT-0011"),
    ]);
    expect(within(panel()).getByText("Hay 10 personas delante de ti")).toBeTruthy();
  });

  it("muestra el estado de cada ventanilla con texto (Libre / Ocupado / Inhabilitado)", async () => {
    const mock = await abrirVistaCliente(1);

    await cajero(async () => {
      await mock.asignar_siguiente({ ventanillaId: "V01" });
      await mock.cambiar_estado_ventanilla({ ventanillaId: "V03", habilitada: false });
    });

    expect(await screen.findByText("No recibe turnos")).toBeTruthy();
    expect(screen.getByText("Atendiendo: T-0001")).toBeTruthy();
    expect(screen.getByText("Sin turno en atención")).toBeTruthy();
    for (const estado of ["Ocupado", "Libre", "Inhabilitado"]) {
      expect(screen.getByLabelText(`Estado: ${estado}`)).toBeTruthy();
    }
  });
});

describe("salaEspera — cálculos de presentación", () => {
  it("el personaje es fijo por turno y siempre uno de los existentes", () => {
    for (let secuencia = 1; secuencia <= 50; secuencia++) {
      expect(tipoUsuario(secuencia)).toBe(tipoUsuario(secuencia));
      expect(TIPOS_USUARIO).toContain(tipoUsuario(secuencia));
    }
    const usados = new Set(Array.from({ length: 50 }, (_, i) => tipoUsuario(i + 1)));
    expect(usados.size).toBe(TIPOS_USUARIO.length);
  });

  it("acomoda la fila en zigzag: el carril del medio va al revés", () => {
    expect(Array.from({ length: 9 }, (_, i) => columnaEnFila(i))).toEqual([
      1, 2, 3, 3, 2, 1, 1, 2, 3,
    ]);
  });

  it("redacta cuántos hay delante en singular y plural", () => {
    expect(textoDelante(0)).toBe("Eres el siguiente en la fila");
    expect(textoDelante(1)).toBe("Hay 1 persona delante de ti");
    expect(textoDelante(4)).toBe("Hay 4 personas delante de ti");
  });
});
