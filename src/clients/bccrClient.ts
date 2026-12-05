import { BCCR_BASE_URL } from "../constants/bccr.js";
import { RATE_CACHE_TTL_MS } from "../constants/base.js";
import type {
  BccrIndicatorData,
  BccrSeriesPoint,
  BccrSeriesResponse,
} from "../types/bccr.js";
import type {
  ExchangeRateClient,
  ExchangeRateResult,
} from "../types/base.js";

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

  /**
   * Creates a BCCR client. The access token is never persisted by the client.
   *
   * @param options - API URL, token, and indicator IDs.
   */
  public constructor(options: BccrClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BCCR_BASE_URL;
    this.token = options.token ?? process.env.BCCR_API_TOKEN?.trim() ?? "";
    this.bidIndicatorId = options.bidIndicatorId ?? 317;
    this.sellingIndicatorId = options.sellingIndicatorId ?? 318;
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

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

  private getCostaRicaToday(): string {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Costa_Rica",
    }).format(new Date());
  }

  private async getIndicatorValue(indicatorId: number, date: string): Promise<number> {
    if (!this.token) {
      throw new Error("BCCR API token is missing; set BCCR_API_TOKEN to enable this provider");
    }

    const url = new URL(
      `${this.baseUrl}/indicadoresEconomicos/${String(indicatorId)}/series`
    );
    const apiDate = date.replaceAll("-", "/");

    url.search = new URLSearchParams({
      fechaInicio: apiDate,
      fechaFin: apiDate,
      idioma: "ES",
    }).toString();

    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${this.token}`,
      },
    });

    if (response.status === 429) {
      throw new Error("Rate limit exceeded on BCCR API (HTTP 429). Try again shortly.");
    }

    if (!response.ok) {
      throw new Error(`BCCR API request failed with HTTP ${String(response.status)}`);
    }

    const payload: unknown = await response.json();
    const parsed = this.parseResponse(payload);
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
   */
  public async getUsdToCrcRate(date?: string): Promise<ExchangeRateResult> {
    const requestedDate = date ?? this.getCostaRicaToday();
    const cached = this.cache.get(requestedDate);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const [bid, selling] = await Promise.all([
      this.getIndicatorValue(this.bidIndicatorId, requestedDate),
      this.getIndicatorValue(this.sellingIndicatorId, requestedDate),
    ]);
    const result: ExchangeRateResult = {
      date: requestedDate,
      currency: "USD",
      targetCurrency: "CRC",
      provider: "bccr",
      bid,
      selling,
    };

    this.cache.set(requestedDate, {
      expiresAt: Date.now() + RATE_CACHE_TTL_MS,
      data: result,
    });

    return result;
  }
}
