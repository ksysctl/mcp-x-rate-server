import { afterEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { RateClientFactory } from "../src/clients/rateClientFactory.js";
import type { RateConfiguration } from "../src/types/base.js";
import { RateProvider } from "../src/types/base.js";

const config: RateConfiguration = {
  debug: false,
  primary: RateProvider.BCCR,
  fallback: {
    enabled: true,
    provider: RateProvider.DGT,
  },
  clients: {
    dgt: {
      baseUrl: "https://api.hacienda.go.cr",
    },
    bccr: {
      baseUrl:
        "https://apim.bccr.fi.cr/SDDE/api/Bccr.Ge.SDDE.Publico.Indicadores.API",
      bidIndicatorId: 317,
      sellingIndicatorId: 318,
      token: "",
    },
  },
};

void describe("RateClientFactory", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  void it("uses the configured fallback when the primary provider fails", async () => {
    void mock.method(globalThis, "fetch", (input: string | URL | Request) => {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;

      assert.equal(new URL(url).pathname, "/indicadores/tc/dolar");

      return new Response(
        JSON.stringify({
          compra: { fecha: "2026-10-15", valor: 502.5 },
          venta: { fecha: "2026-10-15", valor: 509 },
        }),
        { status: 200 }
      );
    });

    const rateClient = new RateClientFactory().create(config);
    const result = await rateClient.getUsdToCrcRate();

    assert.deepEqual(result, {
      date: "2026-10-15",
      currency: "USD",
      targetCurrency: "CRC",
      provider: "dgt",
      bid: 502.5,
      selling: 509,
    });
  });

  void it("enables client diagnostics from configuration", async () => {
    const stderrWrite = mock.method(process.stderr, "write", () => true);
    mock.method(console, "error", () => undefined);
    void mock.method(globalThis, "fetch", () =>
      new Response(
        JSON.stringify({
          compra: { fecha: "2026-10-15", valor: 502.5 },
          venta: { fecha: "2026-10-15", valor: 509 },
        }),
        { status: 200 }
      )
    );

    const rateClient = new RateClientFactory().create({
      ...config,
      debug: true,
    });

    await rateClient.getUsdToCrcRate();

    assert.ok(stderrWrite.mock.callCount() > 0);
  });

  void it("returns primary provider errors directly when fallback is disabled", async () => {
    const rateClient = new RateClientFactory().create({
      ...config,
      fallback: {
        ...config.fallback,
        enabled: false,
      },
    });

    await assert.rejects(
      () => rateClient.getUsdToCrcRate("2026-10-15"),
      /BCCR API token is missing/
    );
  });
});
