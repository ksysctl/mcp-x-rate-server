/**
 * Normalized USD/CRC exchange rate returned by a provider client.
 */
export interface ExchangeRateResult {
  date: string;
  currency: CurrencyCode.USD;
  targetCurrency: CurrencyCode.CRC;
  /** Provider that returned this result, including after factory fallback. */
  provider: RateProvider;
  bid: number;     // Compra
  selling: number; // Venta
}

/**
 * ISO 4217 currency codes supported by the exchange-rate domain.
 */
export enum CurrencyCode {
  USD = "USD",
  CRC = "CRC",
}

/**
 * Common contract implemented by all exchange-rate providers.
 */
export interface ExchangeRateClient {
  /**
   * Fetches today's or a historical USD/CRC rate from this provider.
   *
   * @param date - Optional date in `YYYY-MM-DD` format.
   * @returns The normalized rate, including the provider that returned it.
   */
  getUsdToCrcRate(date?: string): Promise<ExchangeRateResult>;
}

/**
 * Supported upstream exchange-rate providers.
 */
export enum RateProvider {
  DGT = "dgt",
  BCCR = "bccr",
}

/**
 * Runtime settings for provider selection, fallback, URLs, and credentials.
 */
export interface RateConfiguration {
  /** Enables provider request lifecycle and failure diagnostics on stderr. */
  debug: boolean;
  primary: RateProvider;
  fallback: {
    enabled: boolean;
    /** Must differ from `primary`, even when fallback is disabled. */
    provider: RateProvider;
  };
  clients: {
    dgt: {
      baseUrl: string;
    };
    bccr: {
      baseUrl: string;
      bidIndicatorId: number;
      sellingIndicatorId: number;
      token: string;
    };
  };
}
