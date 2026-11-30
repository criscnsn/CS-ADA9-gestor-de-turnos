/**
 * Espera a que termine cualquier transición de píxeles activa (`[data-testid="transicion-pixeles"]`).
 */
export async function esperarSinTransicionPixeles() {
  const capaPixeles = await $('[data-testid="transicion-pixeles"]');
  if (await capaPixeles.isExisting()) {
    await capaPixeles.waitForExist({
      reverse: true,
      timeout: 6000,
      timeoutMsg: "La transición de píxeles no finalizó dentro del tiempo esperado.",
    });
  }
}

/**
 * Espera a que termine la animación de pincelada al cancelar desde Vista Cliente (`[data-testid="pincelada"]`).
 */
export async function esperarSinPincelada() {
  const pincelada = await $('[data-testid="pincelada"]');
  if (await pincelada.isExisting()) {
    await pincelada.waitForExist({
      reverse: true,
      timeout: 6000,
      timeoutMsg: "La transición de pincelada no finalizó dentro del tiempo esperado.",
    });
  }
}

/**
 * Desplaza un elemento al área visible, espera que esté habilitado y ejecuta clic.
 */
export async function hacerClicSeguro(elemento) {
  await elemento.waitForExist({ timeout: 10000 });
  await browser
    .execute((el) => {
      el.scrollIntoView({ block: "center", inline: "nearest" });
    }, elemento)
    .catch(() => {});
  await elemento.waitForDisplayed({ timeout: 10000 });
  await browser.waitUntil(async () => await elemento.isEnabled(), {
    timeout: 10000,
    timeoutMsg: "El elemento permaneció deshabilitado antes de poder hacer clic.",
  });

  // En Linux con WebKitGTK (wry), el filtro SVG de pantalla completa (#vc-abombado) desvía
  // las coordenadas del hit-test nativo de WebKitWebDriver provocando reintentos de ~6 s por clic.
  if (process.platform === "linux" && !browser.options.baseUrl) {
    await browser.execute((el) => {
      el.focus();
      el.click();
    }, elemento);
    return;
  }

  await elemento.click();
}

/**
 * Abre la raíz en modo web (Vite), ajusta dimensiones cómodas de escritorio y espera a que
 * concluya la pantalla de bienvenida (`[data-testid="pantalla-carga"]`) y la carga inicial.
 */
export async function esperarAppLista() {
  await browser.setWindowRect(null, null, 1280, 900).catch(() => {});

  if (browser.options.baseUrl) {
    await browser.url("/");
  }

  const pantallaCarga = await $('[data-testid="pantalla-carga"]');
  if (await pantallaCarga.isExisting()) {
    await pantallaCarga.waitForExist({
      reverse: true,
      timeout: 12000,
      timeoutMsg: "La pantalla de bienvenida de SGT no desapareció dentro del tiempo esperado.",
    });
  }

  const cargandoEstado = await $(".sgt-cargando");
  if (await cargandoEstado.isExisting()) {
    await cargandoEstado.waitForExist({
      reverse: true,
      timeout: 10000,
      timeoutMsg: "El indicador de carga inicial de estado no finalizó.",
    });
  }

  await esperarSinTransicionPixeles();
}

/**
 * Regresa al selector inicial si actualmente hay una vista abierta y entra a Vista Cliente.
 */
export async function irAVistaCliente() {
  const btnCambiarVista = await $("button=Cambiar vista");
  if (await btnCambiarVista.isExisting()) {
    await hacerClicSeguro(btnCambiarVista);
    await $("#sgt-selector-titulo").waitForDisplayed({ timeout: 10000 });
    await esperarSinTransicionPixeles();
  }

  const btnEntrarCliente = await $("button=Entrar como Cliente");
  await hacerClicSeguro(btnEntrarCliente);
  await $("#vista-cliente-titulo").waitForDisplayed({ timeout: 10000 });
  await esperarSinTransicionPixeles();
}

/**
 * Regresa al selector inicial si actualmente hay una vista abierta y entra a Vista Cajero.
 */
export async function irAVistaCajero() {
  const btnCambiarVista = await $("button=Cambiar vista");
  if (await btnCambiarVista.isExisting()) {
    await hacerClicSeguro(btnCambiarVista);
    await $("#sgt-selector-titulo").waitForDisplayed({ timeout: 10000 });
    await esperarSinTransicionPixeles();
  }

  const btnEntrarCajero = await $("button=Entrar como Cajero");
  await hacerClicSeguro(btnEntrarCajero);
  await $('[data-testid="vista-cajero-raiz"]').waitForDisplayed({ timeout: 10000 });
  await esperarSinTransicionPixeles();
}
