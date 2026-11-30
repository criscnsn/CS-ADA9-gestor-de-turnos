import assert from "node:assert/strict";
import {
  esperarAppLista,
  hacerClicSeguro,
  irAVistaCajero,
  irAVistaCliente,
} from "../helpers/app.mjs";

describe("Flujo crítico E2E 1 — Atención completa de turno (#12-B)", () => {
  it("registra un turno en Vista Cliente, lo asigna y finaliza en Vista Cajero y lo conserva en Historial", async () => {
    await esperarAppLista();

    // 1. Registrar turno desde Vista Cliente (RF-01, RF-02, RNF-U01)
    await irAVistaCliente();
    await hacerClicSeguro(await $("button=Sacar turno"));

    const resumenMiTurno = await $(".vc-acordeon__resumen");
    await resumenMiTurno.waitForDisplayed({ timeout: 10000 });
    assert.match(await resumenMiTurno.getText(), /t-0001/i);
    assert.match(await resumenMiTurno.getText(), /en espera/i);

    const boletoEnFila = await $(".vc-fila .vc-ticket__id");
    await boletoEnFila.waitForDisplayed({ timeout: 5000 });
    assert.match(await boletoEnFila.getText(), /^t-0001$/i);

    // 2. Cambiar a Vista Cajero y verificar el turno en la cola FIFO (RF-03)
    await irAVistaCajero();

    const listaFifo = await $('[data-testid="lista-fila-fifo"]');
    await listaFifo.waitForDisplayed({ timeout: 10000 });
    assert.match(await listaFifo.getText(), /t-0001/i);

    // 3. Asignar siguiente turno a la ventanilla V01 (RF-04, RF-05, CV-01)
    await hacerClicSeguro(await $('[data-testid="selector-ventanilla-V01"]'));
    await hacerClicSeguro(await $("button=Asignar siguiente"));

    const turnoEnExpediente = await $(
      '[data-testid="expediente-turno-actual"] .sgt-cajero__expediente-id',
    );
    await browser.waitUntil(async () => /^t-0001$/i.test(await turnoEnExpediente.getText()), {
      timeout: 10000,
      timeoutMsg: "El expediente de V01 no mostró el turno T-0001 en atención.",
    });

    const dialogoCliente = await $('[data-testid="dialogo-cliente"]');
    await dialogoCliente.waitForDisplayed({ timeout: 5000 });
    assert.match(await dialogoCliente.getText(), /t-0001 dice:/i);

    const casetaV01 = await $('[data-testid="selector-ventanilla-V01"]');
    assert.match(await casetaV01.getText(), /ocupado/i);

    // 4. Finalizar atención en V01 y comprobar liberación de la ventanilla (RF-06, RF-07, CV-04)
    await hacerClicSeguro(await $("button=Finalizar"));

    await browser.waitUntil(async () => /^despejado$/i.test(await turnoEnExpediente.getText()), {
      timeout: 10000,
      timeoutMsg: "La cabina V01 no volvió al estado DESPEJADO tras finalizar la atención.",
    });
    assert.match(await casetaV01.getText(), /libre/i);

    // 5. Verificar persistencia en el Historial oficial (RF-10, CV-10)
    await hacerClicSeguro(await $("#tab-cajero-historial"));

    const filaHistorial = await $('[data-testid="fila-historial-T-0001"]');
    await filaHistorial.waitForDisplayed({ timeout: 10000 });
    const textoFilaHistorial = await filaHistorial.getText();
    assert.match(textoFilaHistorial, /t-0001/i);
    assert.match(textoFilaHistorial, /atendido/i);
    assert.match(textoFilaHistorial, /v01/i);
  });
});
