import type {
  DgtCurrentResponse,
  DgtHistoricEntry,
  DgtRateItem,
} from "../types/dgt.js";
import type {
  ExchangeRateClient,
  ExchangeRateResult,
} from "../types/base.js";
import { CurrencyCode, RateProvider } from "../types/base.js";
import {
  COSTA_RICA_TIME_ZONE,
  HTTP_STATUS_TOO_MANY_REQUESTS,
  ISO_DATE_LOCALE,
  RATE_CACHE_TTL_MS,
} from "../constants/base.js";
import { DGT_BASE_URL } from "../constants/dgt.js";
import { ClientLogger } from "./clientLogger.js";

/**
 * Client for fetching and caching current or historical USD/CRC exchange rates.
 */
export class DgtClient implements ExchangeRateClient {
  private readonly cache = new Map<string, { expiresAt: number; data: ExchangeRateResult }>();
  private readonly logger: ClientLogger;

  /**
   * Creates a DGT client using the configured API base URL.
   *
   * @param baseUrl - Optional DGT API base URL, primarily for configuration and tests.
   * @param debug - Whether to emit request diagnostics to stderr.
   */
  public constructor(
    private readonly baseUrl: string = DGT_BASE_URL,
    debug = false
  ) {
    this.logger = new ClientLogger("DgtClient", debug);
  }

  /**
   * Checks whether an unknown value is a non-array object.
   *
   * @param value - Value to inspect.
   * @returns `true` when the value can be safely read as an object.
   */
  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  /**
   * Validates the optional fields in a DGT rate item.
   *
   * @param value - Value to validate.
   * @returns `true` when the value matches the DGT rate item shape.
   */
  private isDgtRateItem(value: unknown): value is DgtRateItem {
    return (
      this.isRecord(value) &&
      (value.fecha === undefined || typeof value.fecha === "string") &&
      (value.valor === undefined || typeof value.valor === "number")
    );
  }

  /**
   * Validates either supported representation of a DGT rate value.
   *
   * @param value - Value to validate.
   * @returns `true` for a numeric rate or a structured DGT rate item.
   */
  private isDgtRateValue(value: unknown): value is number | DgtRateItem {
    return typeof value === "number" || this.isDgtRateItem(value);
  }

  /**
   * Validates the optional fields in a DGT historical response entry.
   *
   * @param value - Value to validate.
   * @returns `true` when the value matches the historical entry shape.
   */
  private isDgtHistoricEntry(value: unknown): value is DgtHistoricEntry {
    return (
      this.isRecord(value) &&
      (value.fecha === undefined || typeof value.fecha === "string") &&
      (value.compra === undefined || this.isDgtRateValue(value.compra)) &&
      (value.venta === undefined || this.isDgtRateValue(value.venta))
    );
  }

  /**
   * Gets today's date using Costa Rica's local calendar date.
   *
   * @returns The current date in `YYYY-MM-DD` format.
   */
  private getCostaRicaToday(): string {
    return new Intl.DateTimeFormat(ISO_DATE_LOCALE, {
      timeZone: COSTA_RICA_TIME_ZONE,
    }).format(new Date());
  }

  /**
   * Extracts a finite numeric rate from either supported DGT value shape.
   *
   * @param field - Rate value from the DGT response.
   * @returns The parsed numeric rate.
   * @throws {Error} When the field does not contain a finite numeric rate.
   */
  private extractNumericRate(field: number | DgtRateItem | undefined): number {
    if (typeof field === "number" && Number.isFinite(field)) return field;

    if (field && typeof field === "object") {
      const value: unknown = field.valor;

      if (typeof value === "number" && Number.isFinite(value)) {
        return value;
      }
    }

    throw new Error("Unexpected response structure from DGT API");
  }

  /**
   * Validates and projects the current-rate response fields.
   *
   * @param payload - Untrusted JSON response from DGT.
   * @returns The validated current-rate response.
   * @throws {Error} When the payload or either provided rate field is malformed.
   */
  private parseCurrentResponse(payload: unknown): DgtCurrentResponse {
    if (!this.isRecord(payload)) {
      throw new Error("Unexpected response structure from DGT API");
    }

    const parsed: DgtCurrentResponse = {};

    if (payload.compra !== undefined) {
      if (!this.isDgtRateItem(payload.compra)) {
        throw new Error("Unexpected response structure from DGT API");
      }

      parsed.compra = payload.compra;
    }

    if (payload.venta !== undefined) {
      if (!this.isDgtRateItem(payload.venta)) {
        throw new Error("Unexpected response structure from DGT API");
      }

      parsed.venta = payload.venta;
    }

    return parsed;
  }

  /**
   * Clears cached current and historical exchange rates.
   *
   * Primarily used to isolate requests in tests or force fresh DGT API calls.
   */
  public clearCache(): void {
    this.cache.clear();
  }

  /**
   * Fetches the current or historical USD/CRC exchange rate.
   *
   * @param date - Optional date in `YYYY-MM-DD` format. Omit it to fetch today's rate.
   * @returns The normalized bid and selling rates, tagged with provider `dgt`.
   * @throws {Error} When the DGT API request fails or returns unexpected or unavailable data.
   * @remarks Emits lifecycle diagnostics only when debug mode is enabled.
   */
  public async getUsdToCrcRate(date?: string): Promise<ExchangeRateResult> {
    const cacheKey = date ?? "current";

    this.logger.debug("Rate request started", {
      requestedDate: cacheKey,
    });

    try {
      return await this.fetchRate(date, cacheKey);
    } catch (error) {
      this.logger.log("error", "Rate request failed", {
        requestedDate: cacheKey,
        error: error instanceof Error ? error.message : String(error),
      });

      throw error;
    }
  }

  /**
   * Reads a valid cached rate or fetches and caches a fresh DGT response.
   *
   * @param date - Optional historical date.
   * @param cacheKey - Key for the requested date or current rate.
   * @returns The normalized USD/CRC rate.
   * @throws {Error} When the API request or response parsing fails.
   */
  private async fetchRate(
    date: string | undefined,
    cacheKey: string
  ): Promise<ExchangeRateResult> {
    const cached = this.cache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      this.logger.debug("Returning cached rate", {
        requestedDate: cacheKey,
      });

      return cached.data;
    }

    const url = date
      ? `${this.baseUrl}/indicadores/tc/dolar/historico?d=${encodeURIComponent(date)}&h=${encodeURIComponent(date)}`
      : `${this.baseUrl}/indicadores/tc/dolar`;

    this.logger.debug("Requesting upstream rate", {
      requestedDate: cacheKey,
      requestType: date ? "historical" : "current",
    });

    const response = await fetch(url, {
      headers: { Accept: "application/json" },
    });

    this.logger.debug("Upstream response received", {
      requestedDate: cacheKey,
      status: response.status,
    });

    if (response.status === HTTP_STATUS_TOO_MANY_REQUESTS) {
      throw new Error(
        `Rate limit exceeded on DGT API (HTTP ${String(HTTP_STATUS_TOO_MANY_REQUESTS)}). Try again shortly.`
      );
    }

    if (!response.ok) {
      throw new Error(`DGT API request failed with HTTP ${String(response.status)}`);
    }

    const payload: unknown = await response.json();
    let result: ExchangeRateResult;

    if (!date) {
      const data = this.parseCurrentResponse(payload);
      result = {
        date: data.venta?.fecha ?? data.compra?.fecha ?? this.getCostaRicaToday(),
        currency: CurrencyCode.USD,
        targetCurrency: CurrencyCode.CRC,
        provider: RateProvider.DGT,
        bid: this.extractNumericRate(data.compra),
        selling: this.extractNumericRate(data.venta),
      };
    } else {
      const entries: unknown[] = Array.isArray(payload) ? payload : [];
      // Prefer an exact date match; some historical responses omit the date.
      const entry = entries.find(
        (candidate): candidate is DgtHistoricEntry =>
          this.isDgtHistoricEntry(candidate) && candidate.fecha === date
      ) ?? entries.find(
        (candidate): candidate is DgtHistoricEntry =>
          this.isDgtHistoricEntry(candidate) && candidate.fecha === undefined
      );

      if (!entry) {
        throw new Error(`No exchange rate data found for date ${date}`);
      }

      result = {
        date: entry.fecha ?? date,
        currency: CurrencyCode.USD,
        targetCurrency: CurrencyCode.CRC,
        provider: RateProvider.DGT,
        bid: this.extractNumericRate(entry.compra),
        selling: this.extractNumericRate(entry.venta),
      };
    }

    this.cache.set(cacheKey, { expiresAt: Date.now() + RATE_CACHE_TTL_MS, data: result });

    this.logger.debug("Rate fetched and cached", {
      requestedDate: cacheKey,
      provider: result.provider,
    });

    return result;
  }
}

/**
 * Shared DGT client instance used by MCP tool handlers.
 */
export const dgtClient = new DgtClient();
