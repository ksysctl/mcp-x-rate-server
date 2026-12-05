/**
 * Normalized USD/CRC exchange rate returned by any configured provider.
 */
export interface ExchangeRateResult {
  date: string;
  currency: "USD";
  targetCurrency: "CRC";
  bid: number;     // Compra
  selling: number; // Venta
}

/**
 * Common contract implemented by all exchange-rate providers.
 */
export interface ExchangeRateClient {
  getUsdToCrcRate(date?: string): Promise<ExchangeRateResult>;
}

/**
 * Supported upstream exchange-rate providers.
 */
export type RateProvider = "dgt" | "bccr";

/**
 * Runtime settings for provider selection, fallback, URLs, and credentials.
 */
export interface RateConfiguration {
  primary: RateProvider;
  fallback: {
    enabled: boolean;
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
