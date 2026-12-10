import assert from "node:assert/strict";
import { it } from "node:test";
import {
  BccrClient,
  CurrencyCode,
  DgtClient,
  loadRateConfiguration,
  RateClientFactory,
  RateProvider,
} from "dgt-x-rate-mcp";
import type {
  BccrClientOptions,
  ExchangeRateClient,
  ExchangeRateResult,
  RateConfiguration,
} from "dgt-x-rate-mcp";

void it("exports the direct clients, configuration loader, and factory", () => {
  const options: BccrClientOptions = {};

  assert.ok(new BccrClient(options) instanceof BccrClient);
  assert.ok(new DgtClient() instanceof DgtClient);
  assert.equal(typeof loadRateConfiguration, "function");
  assert.equal(typeof RateClientFactory, "function");
});

void it("returns the exact BCCR selling rate and rejects a missing date", async (context) => {
  const overrides = {
    MCP_RATE_CONFIG_PATH: "",
    RATE_DEBUG: "false",
    RATE_PRIMARY_PROVIDER: "bccr",
    RATE_FALLBACK_PROVIDER: "dgt",
    RATE_FALLBACK_ENABLED: "false",
    BCCR_API_TOKEN: "test-token",
    BCCR_BASE_URL: "https://bccr.example",
    DGT_BASE_URL: "https://dgt.example",
  };
  const originalEnvironment = process.env;

  context.after(() => {
    process.env = originalEnvironment;
  });
  process.env = { ...originalEnvironment, ...overrides };

  const configuration: RateConfiguration = loadRateConfiguration();
  const client: ExchangeRateClient = new RateClientFactory().create(configuration);
  const date = "2026-10-15";
  const missingDate = "2026-10-16";
  let expectedQueryDate = "2026/10/15";
  const fetchMock = context.mock.method(
    globalThis,
    "fetch",
    (url: URL, init?: RequestInit): Response => {
      assert.equal(url.origin, overrides.BCCR_BASE_URL);
      assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer test-token");
      assert.match(url.pathname, /^\/indicadoresEconomicos\/(317|318)\/series$/);

      const indicator = url.pathname.split("/").at(-2);

      assert.equal(url.searchParams.get("fechaInicio"), expectedQueryDate);
      assert.equal(url.searchParams.get("fechaFin"), expectedQueryDate);

      return Response.json({
        estado: true,
        datos: [{
          codigoIndicador: indicator,
          series: [{ fecha: date, valorDatoPorPeriodo: indicator === "317" ? 502.5 : 509 }],
        }],
      });
    }
  );

  const result: ExchangeRateResult = await client.getUsdToCrcRate(date);

  assert.deepEqual(result, {
    date,
    currency: CurrencyCode.USD,
    targetCurrency: CurrencyCode.CRC,
    provider: RateProvider.BCCR,
    bid: 502.5,
    selling: 509,
  });
  assert.equal(fetchMock.mock.callCount(), 2);

  expectedQueryDate = "2026/10/16";
  await assert.rejects(
    () => client.getUsdToCrcRate(missingDate),
    /No BCCR exchange rate data found for indicator (317|318) on 2026-10-16/
  );
  assert.equal(fetchMock.mock.callCount(), 4);
});
