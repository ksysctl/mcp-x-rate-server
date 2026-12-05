import { BccrClient } from "./bccrClient.js";
import { DgtClient } from "./dgtClient.js";
import type {
  ExchangeRateClient,
  ExchangeRateResult,
  RateConfiguration,
  RateProvider,
} from "../types/base.js";

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Builds a normalized rate client from provider settings, including optional
 * failover to a secondary provider.
 */
export class RateClientFactory {
  private createProvider(
    provider: RateProvider,
    configuration: RateConfiguration
  ): ExchangeRateClient {
    if (provider === "dgt") {
      return new DgtClient(configuration.clients.dgt.baseUrl);
    }

    return new BccrClient(configuration.clients.bccr);
  }

  /**
   * Creates a client that uses the configured primary provider and, if enabled,
   * retries failed requests through the configured fallback provider.
   *
   * @param configuration - Validated provider configuration.
   * @returns A normalized exchange-rate client.
   */
  public create(configuration: RateConfiguration): ExchangeRateClient {
    const primary = this.createProvider(configuration.primary, configuration);

    if (!configuration.fallback.enabled) {
      return primary;
    }

    const fallback = this.createProvider(configuration.fallback.provider, configuration);

    return {
      getUsdToCrcRate: async (date?: string): Promise<ExchangeRateResult> => {
        try {
          return await primary.getUsdToCrcRate(date);
        } catch (primaryError) {
          try {
            return await fallback.getUsdToCrcRate(date);
          } catch (fallbackError) {
            throw new Error(
              `Primary provider ${configuration.primary} failed: ${describeError(primaryError)}. ` +
                `Fallback provider ${configuration.fallback.provider} failed: ${describeError(fallbackError)}`
            );
          }
        }
      },
    };
  }
}
