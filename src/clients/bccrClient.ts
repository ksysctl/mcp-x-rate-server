import {
  BCCR_API_LANGUAGE,
  BCCR_BASE_URL,
  BCCR_USD_CRC_BID_INDICATOR_ID,
  BCCR_USD_CRC_SELLING_INDICATOR_ID,
} from "../constants/bccr.js";
import {
  COSTA_RICA_TIME_ZONE,
  HTTP_STATUS_TOO_MANY_REQUESTS,
  ISO_DATE_LOCALE,
  RATE_CACHE_TTL_MS,
} from "../constants/base.js";
import type {
  BccrIndicatorData,
  BccrSeriesPoint,
  BccrSeriesResponse,
} from "../types/bccr.js";
import type {
  ExchangeRateClient,
  ExchangeRateResult,
} from "../types/base.js";
import { CurrencyCode, RateProvider } from "../types/base.js";
import { ClientLogger } from "./clientLogger.js";

/**
 * Settings required to query BCCR's authenticated SDDE series API.
 */
export interface BccrClientOptions {
  /** BCCR API base URL. */
  baseUrl?: string;
  /** BCCR Bearer token; defaults to the BCCR_API_TOKEN environment variable. */
  token?: string;
  /** Indicator code for the purchase rate. */
  bidIndicatorId?: number;
  /** Indicator code for the selling rate. */
  sellingIndicatorId?: number;
  /** Enables request lifecycle and failure diagnostics. */
  debug?: boolean;
}

/**
 * Client for fetching and caching current or historical USD/CRC rates from BCCR.
 */
export class BccrClient implements ExchangeRateClient {
  private readonly cache = new Map<string, { expiresAt: number; data: ExchangeRateResult }>();
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly bidIndicatorId: number;
  private readonly sellingIndicatorId: number;
  private readonly logger: ClientLogger;

  /**
   * Creates a BCCR client. The access token is never persisted by the client.
   *
   * @param options - API URL, token, and indicator IDs.
   */
  public constructor(options: BccrClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BCCR_BASE_URL;
    this.token = options.token ?? process.env.BCCR_API_TOKEN?.trim() ?? "";
    this.bidIndicatorId =
      options.bidIndicatorId ?? BCCR_USD_CRC_BID_INDICATOR_ID;
    this.sellingIndicatorId =
      options.sellingIndicatorId ?? BCCR_USD_CRC_SELLING_INDICATOR_ID;
    this.logger = new ClientLogger("BccrClient", options.debug ?? false);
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
   * Validates and projects one point in a BCCR indicator series.
   *
   * @param value - Untrusted series point.
   * @returns The normalized point, or `undefined` when its fields are malformed.
   */
  private parseSeriesPoint(value: unknown): BccrSeriesPoint | undefined {
    if (!this.isRecord(value)) {
      return undefined;
    }

    const date = value.fecha;
    const rate = value.valorDatoPorPeriodo;

    if (date !== undefined && typeof date !== "string") {
      return undefined;
    }

    if (
      rate !== undefined &&
      rate !== null &&
      typeof rate !== "number"
    ) {
      return undefined;
    }

    return {
      ...(typeof date === "string" ? { fecha: date } : {}),
      ...(typeof rate === "number" || rate === null ? { valorDatoPorPeriodo: rate } : {}),
    };
  }

  /**
   * Validates and projects one BCCR indicator and its series.
   *
   * @param value - Untrusted indicator object.
   * @returns The normalized indicator, or `undefined` when its series is malformed.
   */
  private parseIndicatorData(value: unknown): BccrIndicatorData | undefined {
    if (!this.isRecord(value) || !Array.isArray(value.series)) {
      return undefined;
    }

    const series: BccrSeriesPoint[] = [];

    for (const point of value.series) {
      const parsedPoint = this.parseSeriesPoint(point);

      if (!parsedPoint) {
        return undefined;
      }

      series.push(parsedPoint);
    }

    return {
      ...(typeof value.codigoIndicador === "string"
        ? { codigoIndicador: value.codigoIndicador }
        : {}),
      series,
    };
  }

  /**
   * Validates the BCCR API envelope and normalizes its indicator data.
   *
   * @param payload - Untrusted JSON response from BCCR.
   * @returns The normalized series response.
   * @throws {Error} When BCCR rejects the query or the response shape is invalid.
   */
  private parseResponse(payload: unknown): BccrSeriesResponse {
    if (!this.isRecord(payload)) {
      throw new Error("Unexpected response structure from BCCR API");
    }

    if (payload.estado !== undefined && typeof payload.estado !== "boolean") {
      throw new Error("Unexpected response structure from BCCR API");
    }

    if (payload.estado === false) {
      const message = typeof payload.mensaje === "string" ? payload.mensaje : "query failed";
      throw new Error(`BCCR API rejected the query: ${message}`);
    }

    if (!Array.isArray(payload.datos)) {
      throw new Error("Unexpected response structure from BCCR API");
    }

    const data: BccrIndicatorData[] = [];

    for (const item of payload.datos) {
      const parsedItem = this.parseIndicatorData(item);

      if (!parsedItem) {
        throw new Error("Unexpected response structure from BCCR API");
      }

      data.push(parsedItem);
    }

    return { datos: data };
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
   * Fetches one BCCR indicator value for a specific date.
   *
   * @param indicatorId - BCCR indicator identifier.
   * @param date - Requested date in `YYYY-MM-DD` format.
   * @returns The finite numeric value for the requested indicator and date.
   * @throws {Error} When authentication, API retrieval, or response parsing fails.
   */
  private async getIndicatorValue(indicatorId: number, date: string): Promise<number> {
    if (!this.token) {
      throw new Error("BCCR API token is missing; set BCCR_API_TOKEN to enable this provider");
    }

    const url = new URL(
      `${this.baseUrl}/indicadoresEconomicos/${String(indicatorId)}/series`
    );
    // The SDDE API expects slashes although the shared client contract uses hyphens.
    const apiDate = date.replaceAll("-", "/");

    url.search = new URLSearchParams({
      fechaInicio: apiDate,
      fechaFin: apiDate,
      idioma: BCCR_API_LANGUAGE,
    }).toString();

    this.logger.debug("Requesting indicator", {
      indicatorId,
      requestedDate: date,
    });

    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${this.token}`,
      },
    });

    this.logger.debug("Upstream response received", {
      indicatorId,
      requestedDate: date,
      status: response.status,
    });

    if (response.status === HTTP_STATUS_TOO_MANY_REQUESTS) {
      throw new Error(
        `Rate limit exceeded on BCCR API (HTTP ${String(HTTP_STATUS_TOO_MANY_REQUESTS)}). Try again shortly.`
      );
    }

    if (!response.ok) {
      throw new Error(`BCCR API request failed with HTTP ${String(response.status)}`);
    }

    const payload: unknown = await response.json();
    const parsed = this.parseResponse(payload);
    // Some responses omit the indicator code, so use the first returned series as a fallback.
    const indicator = parsed.datos?.find(
      (item) => item.codigoIndicador === String(indicatorId)
    ) ?? parsed.datos?.[0];
    const point = indicator?.series?.find((item) => item.fecha === date);

    if (
      !point ||
      typeof point.valorDatoPorPeriodo !== "number" ||
      !Number.isFinite(point.valorDatoPorPeriodo)
    ) {
      throw new Error(`No BCCR exchange rate data found for indicator ${String(indicatorId)} on ${date}`);
    }

    return point.valorDatoPorPeriodo;
  }

  /**
   * Clears cached current and historical exchange rates.
   */
  public clearCache(): void {
    this.cache.clear();
  }

  /**
   * Fetches and normalizes BCCR's purchase and sale indicators into the shared
   * USD/CRC response shape.
   *
   * @param date - Optional date in `YYYY-MM-DD` format. Omit for today's rate.
   * @returns The normalized bid and selling rates, tagged with provider `bccr`.
   * @throws {Error} When authentication, API retrieval, or rate parsing fails.
   * @remarks Emits lifecycle diagnostics only when debug mode is enabled.
   */
  public async getUsdToCrcRate(date?: string): Promise<ExchangeRateResult> {
    const requestedDate = date ?? this.getCostaRicaToday();

    this.logger.debug("Rate request started", {
      requestedDate,
    });

    try {
      return await this.fetchRate(requestedDate);
    } catch (error) {
      this.logger.log("error", "Rate request failed", {
        requestedDate,
        error: error instanceof Error ? error.message : String(error),
      });

      throw error;
    }
  }

  /**
   * Reads a valid cached rate or fetches and caches both BCCR indicators.
   *
   * @param requestedDate - Date to request in `YYYY-MM-DD` format.
   * @returns The normalized USD/CRC rate.
   * @throws {Error} When either indicator request or response parsing fails.
   */
  private async fetchRate(requestedDate: string): Promise<ExchangeRateResult> {
    const cached = this.cache.get(requestedDate);

    if (cached && cached.expiresAt > Date.now()) {
      this.logger.debug("Returning cached rate", {
        requestedDate,
      });

      return cached.data;
    }

    // These indicator requests are independent, so fetch them concurrently.
    this.logger.debug("Fetching purchase and selling indicators", {
      requestedDate,
      bidIndicatorId: this.bidIndicatorId,
      sellingIndicatorId: this.sellingIndicatorId,
    });

    const [bid, selling] = await Promise.all([
      this.getIndicatorValue(this.bidIndicatorId, requestedDate),
      this.getIndicatorValue(this.sellingIndicatorId, requestedDate),
    ]);
    const result: ExchangeRateResult = {
      date: requestedDate,
      currency: CurrencyCode.USD,
      targetCurrency: CurrencyCode.CRC,
      provider: RateProvider.BCCR,
      bid,
      selling,
    };

    this.cache.set(requestedDate, {
      expiresAt: Date.now() + RATE_CACHE_TTL_MS,
      data: result,
    });

    this.logger.debug("Rate fetched and cached", {
      requestedDate,
      provider: result.provider,
    });

    return result;
  }
}
