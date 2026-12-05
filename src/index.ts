#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { handleGetUsdToCrcRate } from "./helpers/getUsdToCrcRate.js";
import { loadRateConfiguration } from "./settings/rateConfiguration.js";
import { RateClientFactory } from "./clients/rateClientFactory.js";

/**
 * Reads the package version used by Release Please as the canonical version.
 *
 * @returns The package version string.
 * @throws {Error} When package metadata cannot be read or has no version.
 */
function getPackageVersion(): string {
  // The compiled entry point is in build/src, two levels below package.json.
  const packageData: unknown = JSON.parse(
    readFileSync(new URL("../../package.json", import.meta.url), "utf8")
  );

  if (
    typeof packageData !== "object" ||
    packageData === null ||
    !("version" in packageData) ||
    typeof packageData.version !== "string"
  ) {
    throw new Error("Package metadata does not contain a valid version");
  }

  return packageData.version;
}

async function main(): Promise<void> {
  const server = new McpServer({
    name: "dgt-x-rate-mcp",
    version: getPackageVersion(),
  });
  const rateClient = new RateClientFactory().create(loadRateConfiguration());

  server.registerTool(
    "get_usd_crc_rate",
    {
      description:
        "Get the official Costa Rica USD to CRC (Colones) bid (compra) and selling (venta) exchange rate for today or a specific date, including which provider (DGT or BCCR) supplied it.",
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
      inputSchema: {
        date: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
          .optional()
          .describe("Optional specific date in YYYY-MM-DD format (e.g. 2026-11-21). Omit for the current date."),
      },
    },
    async ({ date }) => handleGetUsdToCrcRate(date, rateClient)
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("dgt-x-rate-mcp server running on stdio");
}

main().catch((error: unknown) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
