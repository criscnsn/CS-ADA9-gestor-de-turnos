/**
 * Abre la raíz en modo web (Vite) y espera a que concluya la pantalla de bienvenida
 * (`[data-testid="pantalla-carga"]`) y la carga inicial del estado del SGT.
 */
export async function esperarAppLista() {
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
}
