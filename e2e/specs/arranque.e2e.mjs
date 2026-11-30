import assert from "node:assert/strict";
import { esperarAppLista } from "../helpers/app.mjs";

describe("Arranque E2E del Sistema de Gestión de Turnos (#12-A)", () => {
  it("inicia la aplicación, carga el estado inicial y muestra el selector de vistas", async () => {
    await esperarAppLista();

    const tituloDocumento = await browser.getTitle();
    assert.match(
      tituloDocumento,
      /Sistema de Gestión de Turnos|gestor-de-turnos/i,
      `Título de ventana inesperado: "${tituloDocumento}"`,
    );

    const encabezado = await $("#sgt-selector-titulo");
    await encabezado.waitForDisplayed({ timeout: 10000 });
    assert.match(await encabezado.getText(), /^sistema de gestión de turnos \(sgt\)$/i);

    const errorCritico = await $(".sgt-error-critico");
    assert.equal(
      await errorCritico.isExisting(),
      false,
      "No debe mostrarse pantalla de error crítico al arrancar con una base limpia.",
    );

    const btnCliente = await $("button=Entrar como Cliente");
    const btnCajero = await $("button=Entrar como Cajero");

    await btnCliente.waitForDisplayed({ timeout: 5000 });
    await btnCajero.waitForDisplayed({ timeout: 5000 });

    assert.equal(await btnCliente.isEnabled(), true);
    assert.equal(await btnCajero.isEnabled(), true);
  });
});
