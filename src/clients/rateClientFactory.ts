import { BccrClient } from "./bccrClient.js";
import { DgtClient } from "./dgtClient.js";
import type {
  ExchangeRateClient,
  ExchangeRateResult,
  RateConfiguration,
} from "../types/base.js";
import { RateProvider } from "../types/base.js";
import { ClientLogger } from "./clientLogger.js";

/**
 * Converts an unknown thrown value to a readable message.
 *
 * @param error - Value thrown by a provider request.
 * @returns The error message or a string representation of the value.
 */
function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Builds a normalized rate client from provider settings. It tries the
 * configured primary first and uses the configured secondary only when
 * fallback is enabled and the primary request fails.
 */
export class RateClientFactory {
  /**
   * Creates the configured provider client.
   *
   * @param provider - Provider to instantiate.
   * @param configuration - Validated provider configuration.
   * @returns A client configured for the requested provider.
   */
  private createProvider(
    provider: RateProvider,
    configuration: RateConfiguration
  ): ExchangeRateClient {
    if (provider === RateProvider.DGT) {
      return new DgtClient(configuration.clients.dgt.baseUrl, configuration.debug);
    }

    return new BccrClient({
      ...configuration.clients.bccr,
      debug: configuration.debug,
    });
  }

  /**
   * Creates a client that uses the configured primary provider and, if enabled,
   * retries failed requests through the configured fallback provider. The
   * returned result identifies whichever provider succeeded.
   *
   * @param configuration - Validated provider configuration.
   * @returns A normalized exchange-rate client that preserves provider identity.
   */
  public create(configuration: RateConfiguration): ExchangeRateClient {
    const logger = new ClientLogger("RateClientFactory", configuration.debug);

    logger.debug("Rate client configured", {
      primary: configuration.primary,
      fallbackEnabled: configuration.fallback.enabled,
      fallbackProvider: configuration.fallback.provider,
    });

    const primary = this.createProvider(configuration.primary, configuration);

    if (!configuration.fallback.enabled) {
      return primary;
    }

    const fallback = this.createProvider(configuration.fallback.provider, configuration);

    return {
      getUsdToCrcRate: async (date?: string): Promise<ExchangeRateResult> => {
        let primaryError: unknown;

        logger.debug("Trying primary provider", {
          provider: configuration.primary,
          requestedDate: date ?? "current",
        });

        try {
          const result = await primary.getUsdToCrcRate(date);

          logger.debug("Primary provider succeeded", {
            provider: result.provider,
            requestedDate: result.date,
          });

          return result;
        } catch (error) {
          // Retain the primary failure to report both causes if fallback also fails.
          primaryError = error;
          logger.log("error", "Primary provider failed", {
            provider: configuration.primary,
            requestedDate: date ?? "current",
            error: describeError(error),
          });
        }

        logger.debug("Trying fallback provider", {
          provider: configuration.fallback.provider,
          requestedDate: date ?? "current",
        });

        try {
          const result = await fallback.getUsdToCrcRate(date);

          logger.debug("Fallback provider succeeded", {
            provider: result.provider,
            requestedDate: result.date,
          });

          return result;
        } catch (fallbackError) {
          const errorMessage =
            `Primary provider ${configuration.primary} failed: ${describeError(primaryError)}. ` +
            `Fallback provider ${configuration.fallback.provider} failed: ${describeError(fallbackError)}`;

          logger.log("error", "Both providers failed", {
            requestedDate: date ?? "current",
            error: errorMessage,
          });

          throw new Error(
            errorMessage
          );
        }
      },
    };
  }
}
