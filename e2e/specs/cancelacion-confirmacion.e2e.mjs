import assert from "node:assert/strict";
import {
  esperarAppLista,
  esperarSinPincelada,
  hacerClicSeguro,
  irAVistaCajero,
  irAVistaCliente,
} from "../helpers/app.mjs";

describe("Flujo crítico E2E 2 — Cancelación con confirmación explícita (#12-B)", () => {
  it("conserva el turno al rechazar el modal, lo cancela al confirmar y omite el cancelado al asignar en Cajero", async () => {
    await esperarAppLista();

    // 1. Registrar dos turnos consecutivos (T-0001 y T-0002) desde Vista Cliente
    await irAVistaCliente();
    await hacerClicSeguro(await $("button=Sacar turno"));

    await browser.waitUntil(async () => (await $$(".vc-acordeon__item")).length === 1, {
      timeout: 10000,
      timeoutMsg: "No se registró el primer turno T-0001.",
    });

    await hacerClicSeguro(await $("button=Sacar otro turno"));

    await browser.waitUntil(async () => (await $$(".vc-acordeon__item")).length === 2, {
      timeout: 10000,
      timeoutMsg: "No se registró el segundo turno T-0002.",
    });

    // 2. Abrir modal de cancelación para T-0001 y RECHAZAR la confirmación (RNF-U04)
    const primerItemAcordeon = (await $$(".vc-acordeon__item"))[0];
    assert.match(await primerItemAcordeon.getText(), /t-0001/i);
    await hacerClicSeguro(await primerItemAcordeon.$("button=Cancelar"));

    const modal = await $('[role="dialog"]');
    await modal.waitForDisplayed({ timeout: 5000 });
    assert.match(await modal.getText(), /¿cancelar el turno t-0001\?/i);

    await hacerClicSeguro(await modal.$("button=No, mantener turno"));
    await modal.waitForExist({
      reverse: true,
      timeout: 5000,
      timeoutMsg: "El modal de confirmación no se cerró al rechazar la cancelación.",
    });

    // Verificar que T-0001 NO se canceló y ambos turnos permanecen activos en fila
    assert.equal((await $$(".vc-acordeon__item")).length, 2);
    assert.equal((await $$(".vc-fila .vc-lugar")).length, 2);

    // 3. Volver a solicitar cancelación de T-0001 y CONFIRMAR explícitamente (RF-08, RNF-U04)
    const itemT1 = (await $$(".vc-acordeon__item"))[0];
    await hacerClicSeguro(await itemT1.$("button=Cancelar"));

    const modalConfirmar = await $('[role="dialog"]');
    await modalConfirmar.waitForDisplayed({ timeout: 5000 });
    await hacerClicSeguro(await modalConfirmar.$("button=Sí, cancelar"));

    await modalConfirmar.waitForExist({
      reverse: true,
      timeout: 10000,
      timeoutMsg: "El modal de confirmación no se cerró tras confirmar la cancelación.",
    });
    await esperarSinPincelada();

    // T-0001 sale de la fila de espera y T-0002 queda como único turno activo en 1.º lugar
    await browser.waitUntil(async () => (await $$(".vc-acordeon__item")).length === 1, {
      timeout: 10000,
      timeoutMsg: "El turno cancelado T-0001 no salió de los turnos activos.",
    });
    const boletoRestante = await $(".vc-fila .vc-ticket__id");
    assert.match(await boletoRestante.getText(), /^t-0002$/i);

    // 4. En Vista Cajero verificar que asignar siguiente omite T-0001 y toma T-0002 (CV-05)
    await irAVistaCajero();

    const listaFifo = await $('[data-testid="lista-fila-fifo"]');
    await listaFifo.waitForDisplayed({ timeout: 10000 });
    const textoFifo = await listaFifo.getText();
    assert.doesNotMatch(textoFifo, /t-0001/i);
    assert.match(textoFifo, /t-0002/i);

    await hacerClicSeguro(await $('[data-testid="selector-ventanilla-V01"]'));
    await hacerClicSeguro(await $("button=Asignar siguiente"));

    const turnoEnExpediente = await $(
      '[data-testid="expediente-turno-actual"] .sgt-cajero__expediente-id',
    );
    await browser.waitUntil(async () => /^t-0002$/i.test(await turnoEnExpediente.getText()), {
      timeout: 10000,
      timeoutMsg: "V01 debía omitir T-0001 cancelado y asignar directamente T-0002.",
    });

    // 5. En Historial comprobar que T-0001 quedó conservado como Cancelado (RN-09, CV-10)
    await hacerClicSeguro(await $("#tab-cajero-historial"));

    const filaT1 = await $('[data-testid="fila-historial-T-0001"]');
    const filaT2 = await $('[data-testid="fila-historial-T-0002"]');
    await filaT1.waitForDisplayed({ timeout: 10000 });
    await filaT2.waitForDisplayed({ timeout: 10000 });

    assert.match(await filaT1.getText(), /cancelado/i);
    assert.match(await filaT2.getText(), /en atención/i);
  });
});
