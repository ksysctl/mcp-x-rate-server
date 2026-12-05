import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { BccrClient } from "../src/clients/bccrClient.js";

void describe("BccrClient", () => {
  const client = new BccrClient({
    baseUrl:
      "https://apim.bccr.fi.cr/SDDE/api/Bccr.Ge.SDDE.Publico.Indicadores.API",
    token: "test-token",
  });

  beforeEach(() => {
    client.clearCache();
  });

  afterEach(() => {
    mock.restoreAll();
  });

  void it("fetches and normalizes BCCR purchase and selling series", async () => {
    const fetchMock = mock.method(
      globalThis,
      "fetch",
      (input: string | URL | Request, init?: RequestInit) => {
        const requestUrl = new URL(
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url
        );
        const indicatorId = requestUrl.pathname.split("/").at(-2);

        if (!indicatorId) {
          throw new Error("Expected an indicator ID in the BCCR request path");
        }

        assert.equal(
          requestUrl.pathname,
          `/SDDE/api/Bccr.Ge.SDDE.Publico.Indicadores.API/indicadoresEconomicos/${indicatorId}/series`
        );
        assert.equal(requestUrl.searchParams.get("fechaInicio"), "2026/10/15");
        assert.equal(requestUrl.searchParams.get("fechaFin"), "2026/10/15");
        assert.equal(requestUrl.searchParams.get("idioma"), "ES");
        assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer test-token");

        return new Response(
          JSON.stringify({
            estado: true,
            mensaje: "Consulta exitosa",
            datos: [
              {
                codigoIndicador: indicatorId,
                series: [
                  {
                    fecha: "2026-10-15",
                    valorDatoPorPeriodo: indicatorId === "317" ? 502.5 : 509,
                  },
                ],
              },
            ],
          }),
          { status: 200 }
        );
      }
    );

    const result = await client.getUsdToCrcRate("2026-10-15");

    assert.deepEqual(result, {
      date: "2026-10-15",
      currency: "USD",
      targetCurrency: "CRC",
      provider: "bccr",
      bid: 502.5,
      selling: 509,
    });
    assert.equal(fetchMock.mock.callCount(), 2);
  });

  void it("caches normalized rates per requested date", async () => {
    const fetchMock = mock.method(globalThis, "fetch", (input: string | URL | Request) => {
      const requestUrl = new URL(
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url
      );
      const indicatorId = requestUrl.pathname.split("/").at(-2);

      return new Response(
        JSON.stringify({
          estado: true,
          datos: [
            {
              codigoIndicador: indicatorId,
              series: [
                {
                  fecha: "2026-10-15",
                  valorDatoPorPeriodo: indicatorId === "317" ? 502 : 508,
                },
              ],
            },
          ],
        }),
        { status: 200 }
      );
    });

    await client.getUsdToCrcRate("2026-10-15");
    await client.getUsdToCrcRate("2026-10-15");

    assert.equal(fetchMock.mock.callCount(), 2);
  });

  void it("does not make requests without a configured token", async () => {
    const noTokenClient = new BccrClient({ token: "" });
    const fetchMock = mock.method(globalThis, "fetch", () => {
      throw new Error("fetch should not be called");
    });

    await assert.rejects(
      () => noTokenClient.getUsdToCrcRate("2026-10-15"),
      /BCCR API token is missing; set BCCR_API_TOKEN/
    );
    assert.equal(fetchMock.mock.callCount(), 0);
  });

  void it("reports missing data for the requested date", async () => {
    void mock.method(globalThis, "fetch", () =>
      new Response(JSON.stringify({ estado: true, datos: [] }), { status: 200 })
    );

    await assert.rejects(
      () => client.getUsdToCrcRate("2026-10-15"),
      /No BCCR exchange rate data found/
    );
  });

  void it("reports BCCR HTTP rate limits", async () => {
    void mock.method(
      globalThis,
      "fetch",
      () => new Response("Too Many Requests", { status: 429 })
    );

    await assert.rejects(
      () => client.getUsdToCrcRate("2026-10-15"),
      /Rate limit exceeded on BCCR API \(HTTP 429\)/
    );
  });
});
