import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { createMockSgtClient } from "../services/mockSgtClient";
import { FASE_MS } from "./useTransicionPixeles";

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  // jsdom no trae matchMedia: se simula un sistema que sí permite animaciones.
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const capa = () => screen.queryByTestId("transicion-pixeles");

describe("useTransicionPixeles — cambio de vista con disolución por píxeles", () => {
  it("cubre la pantalla, cambia la vista cuando está cubierta y luego la descubre", async () => {
    render(<App client={createMockSgtClient()} initialSearch="" />);
    await screen.findByRole("button", { name: "Entrar como Cliente" });
    await act(async () => vi.advanceTimersByTime(FASE_MS)); // termina el revelado inicial
    expect(capa()).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Entrar como Cliente" }));

    expect(capa()?.className).toContain("sgt-pixeles--cubrir");
    // Mientras cubre sigue el selector; el h1 de la Vista Cliente aún no existe.
    expect(screen.queryByRole("heading", { name: "Vista Cliente", level: 1 })).toBeNull();

    await act(async () => vi.advanceTimersByTime(FASE_MS));
    expect(screen.getByRole("heading", { name: "Vista Cliente", level: 1 })).toBeTruthy();
    expect(capa()?.className).toContain("sgt-pixeles--descubrir");

    await act(async () => vi.advanceTimersByTime(FASE_MS));
    expect(capa()).toBeNull();
  });
});
