import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { z } from "zod";
import { RateProvider } from "../types/base.js";
import type { RateConfiguration } from "../types/base.js";

const providerSchema = z.enum(RateProvider);

const configurationShape = {
  debug: z.boolean().default(false),
  primary: providerSchema,
  fallback: z
    .object({
      enabled: z.boolean(),
      provider: providerSchema,
    })
    .strict(),
};

const configurationSchema = z
  .object({
    ...configurationShape,
    clients: z
      .object({
        dgt: z.object({ baseUrl: z.url() }).strict(),
        bccr: z
          .object({
            baseUrl: z.url(),
            bidIndicatorId: z.number().int().positive(),
            sellingIndicatorId: z.number().int().positive(),
          })
          .strict(),
      })
      .strict(),
  })
  .strict();

const runtimeConfigurationSchema = z
  .object({
    ...configurationShape,
    clients: z
      .object({
        dgt: z.object({ baseUrl: z.url() }).strict(),
        bccr: z
          .object({
            baseUrl: z.url(),
            bidIndicatorId: z.number().int().positive(),
            sellingIndicatorId: z.number().int().positive(),
            token: z.string(),
          })
          .strict(),
      })
      .strict(),
  })
  .strict()
  .refine((value) => value.primary !== value.fallback.provider, {
    message: "Primary and fallback providers must be different",
  });

function getEnvironmentProvider(name: string, current: RateProvider): RateProvider {
  const value = process.env[name]?.trim();

  if (!value) {
    return current;
  }

  return providerSchema.parse(value);
}

function getEnvironmentBoolean(name: string, current: boolean): boolean {
  const value = process.env[name]?.trim().toLowerCase();

  if (!value) {
    return current;
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  throw new Error(`${name} must be "true" or "false"`);
}

/**
 * Loads provider defaults from the JSON file and applies environment
 * overrides. It rejects invalid primary/fallback combinations. Authentication
 * tokens are read from the environment only.
 *
 * @returns Validated provider, fallback, and endpoint settings.
 */
export function loadRateConfiguration(): RateConfiguration {
  const configuredPath = process.env.MCP_RATE_CONFIG_PATH?.trim();
  const configPath = configuredPath
    ? resolve(configuredPath)
    : fileURLToPath(new URL("../../../config/settings.json", import.meta.url));
  const rawConfig: unknown = JSON.parse(readFileSync(configPath, "utf8"));
  const fileConfig = configurationSchema.parse(rawConfig);
  const configWithEnvironment = {
    ...fileConfig,
    debug: getEnvironmentBoolean("RATE_DEBUG", fileConfig.debug),
    primary: getEnvironmentProvider("RATE_PRIMARY_PROVIDER", fileConfig.primary),
    fallback: {
      ...fileConfig.fallback,
      enabled: getEnvironmentBoolean(
        "RATE_FALLBACK_ENABLED",
        fileConfig.fallback.enabled
      ),
      provider: getEnvironmentProvider(
        "RATE_FALLBACK_PROVIDER",
        fileConfig.fallback.provider
      ),
    },
    clients: {
      dgt: {
        baseUrl: process.env.DGT_BASE_URL?.trim() || fileConfig.clients.dgt.baseUrl,
      },
      bccr: {
        ...fileConfig.clients.bccr,
        baseUrl: process.env.BCCR_BASE_URL?.trim() || fileConfig.clients.bccr.baseUrl,
        token: process.env.BCCR_API_TOKEN?.trim() ?? "",
      },
    },
  };

  return runtimeConfigurationSchema.parse(configWithEnvironment);
}
