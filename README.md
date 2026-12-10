# dgt-x-rate-mcp

A Model Context Protocol (MCP) server built with TypeScript that fetches official USD to CRC (Costa Rican Colón) bid (*compra*) and selling (*venta*) exchange rates from Costa Rica's DGT / Ministerio de Hacienda and BCCR APIs.

## Features

- **Current & Historical Rates**: Retrieves today's USD/CRC exchange rate or looks up any historical date (`YYYY-MM-DD`).
- **Provider Selection & Failover**: Uses the configured primary provider and can optionally fail over to the other provider.
- **Provider Transparency**: Every successful result identifies the provider that actually returned the rate, including after failover.
- **Built-in Caching**: Each provider client uses a 15-minute in-memory TTL cache to avoid redundant API calls.
- **Timezone-Aware**: Defaults to Costa Rica local time (`America/Costa_Rica`) when resolving current dates.
- **Strict TypeScript**: Built with ES modules, Zod schema validation, ESLint (`strictTypeChecked`), and Node's native test runner.

## Choose how to use this repository

There are three separate ways to use the rate functionality:

1. **Direct client (no MCP):** Import `RateClientFactory` to use the configured
   primary and optional fallback, or instantiate `DgtClient` / `BccrClient` to
   call one provider directly. See [Direct client use](#direct-client-use-no-mcp).
2. **MCP server:** Run this project as an MCP server and call
   `get_usd_crc_rate` from an MCP client such as VS Code Copilot or Copilot CLI.
   See [Run as an MCP server](#run-as-an-mcp-server).
3. **`dgt-x-rate` Agent Skill:** The skill tells an agent to call the MCP tool;
   it is not a provider client and does not start the MCP server. See
   [Use the `dgt-x-rate` skill](#use-the-dgt-x-rate-skill).

Do not infer which provider will be used from the project name or from this
README. The effective configuration selects the primary, environment variables
can override it, and the result's `provider` field tells you which API returned
that particular rate.

## Available Tools

### `get_usd_crc_rate`

Fetches the official USD to CRC bid and selling exchange rates using the
configured provider.

**Parameters:**
- `date` *(optional, string)*: Specific date in `YYYY-MM-DD` format (e.g., `2026-11-21`). Omit to fetch the current exchange rate.

**Successful response:**
```json
{
  "date": "2026-11-21",
  "currency": "USD",
  "targetCurrency": "CRC",
  "provider": "bccr",
  "bid": 505.12,
  "selling": 511.45
}
```

`provider` is either `"dgt"` or `"bccr"` and identifies the API that returned
the rates. If the tool returns an MCP error (`isError: true`), no successful
rate was retrieved.

## Use the `dgt-x-rate` skill

The full skill instructions are in
[`skills/dgt-x-rate/SKILL.md`](skills/dgt-x-rate/SKILL.md). Copilot's project
skill entry point is in [`.github/skills/dgt-x-rate/`](.github/skills/dgt-x-rate/);
it directs the agent to those full instructions. In a supported Copilot
session, invoke `/dgt-x-rate` or ask for a rate and explicitly name the MCP
server to use.

The skill only provides instructions. You must still configure, start, and
enable the MCP server and its `get_usd_crc_rate` tool. For a live request, use
a prompt such as:

> Use `get_usd_crc_rate` on the BCCR test server for today's official USD/CRC
> rates.

In Copilot CLI, confirm `dgt-x-rate` appears in `/skills list`, confirm the
intended server appears in `/mcp list`, then invoke `/dgt-x-rate` and name that
server. This repository's `.github/skills/dgt-x-rate/` entry point makes the
skill discoverable in a trusted workspace. If you use the canonical skill
outside this repository, install it with the agent client's skill mechanism;
for Copilot CLI, `copilot skill add --project ./skills/dgt-x-rate/SKILL.md`
adds it to the project's recognized skill directory.

The skill package can be created with `npm run package:skill`; it writes
`dist/skill/dgt-x-rate.zip`.

## Upstream API Reference

This server supports the exchange rate endpoints documented in the [Ministerio de Hacienda API Documentation](https://api.hacienda.go.cr/docs):
- **Current USD Rate**: `GET https://api.hacienda.go.cr/indicadores/tc/dolar`
- **Historical USD Rate**: `GET https://api.hacienda.go.cr/indicadores/tc/dolar/historico?d=YYYY-MM-DD&h=YYYY-MM-DD`

The client uses the current-rate endpoint when `date` is omitted. For a
specific date, it uses the historical endpoint and sets both `d` and `h` to
that same `YYYY-MM-DD` value.

The BCCR provider uses the authenticated [SDDE API](https://gee.bccr.fi.cr/indicadoreseconomicos/Documentos/DocumentosMetodologiasNotasTecnicas/Estandar_API_SDDE.pdf), querying the `indicadoresEconomicos/{codigo}/series` endpoint for the configured purchase and sale indicators (defaults: 317 and 318). It sends the access token as a Bearer token and requests the same date for both indicators.

## Install

**Prerequisite:** Node.js `>= 22`.

From a repository checkout, install dependencies and build the JavaScript:

```bash
npm ci
npm run build
```

## Direct client use (no MCP)

Install the package in your application.

```bash
npm install dgt-x-rate-mcp
```

Import from the package root in a Node.js ESM application. Reuse the client
across lookups to benefit from its in-memory cache.

```js
import { RateClientFactory, loadRateConfiguration } from "dgt-x-rate-mcp";

// Uses provider settings and environment overrides.
const client = new RateClientFactory().create(loadRateConfiguration());
const rate = await client.getUsdToCrcRate("2026-11-21");
```

Pass a date in `YYYY-MM-DD` format for a date-specific lookup, or omit it for
the current rate. For a BCCR selling rate tied to a transaction date, set
`BCCR_API_TOKEN` in the application process environment and use `BccrClient`
directly to pin the provider.

```js
import { BccrClient } from "dgt-x-rate-mcp";

const bccr = new BccrClient();
const { date, provider, selling } = await bccr.getUsdToCrcRate("2026-11-21");
```

The direct BCCR client rejects the lookup if either indicator is missing
for the requested date. Catch errors in the application and surface the
lookup failure. To pin DGT, instantiate `DgtClient` instead.

The public ESM entry point also exports the `RateProvider` and `CurrencyCode`
enums and the TypeScript types `BccrClientOptions`, `ExchangeRateClient`,
`ExchangeRateResult`, and `RateConfiguration`. The settings loader reads the
bundled defaults relative to the installed package. A relative path supplied
through `MCP_RATE_CONFIG_PATH` is resolved from the application's working
directory.

## Run as an MCP server

The server exposes `get_usd_crc_rate` over stdio. The tool accepts an optional
`date` in `YYYY-MM-DD` format; omit it for today's rate in the
`America/Costa_Rica` timezone. Successful results include `provider`. On
failure, the tool returns an MCP error (`isError: true`) rather than a rate.

### Run the published package

An MCP client can launch the published server with:

```json
{
  "mcpServers": {
    "dgt-x-rate-mcp": {
      "command": "npx",
      "args": ["-y", "dgt-x-rate-mcp"]
    }
  }
}
```

### Run this checkout in VS Code

The repository includes [`.vscode/mcp.json`](.vscode/mcp.json), with separate
local DGT and BCCR test servers. Both disable fallback so the returned
`provider` proves which upstream answered. The BCCR entry prompts for its token
using a password input; the token is not saved in the file.

1. Run `npm ci` and `npm run build` at the repository root.
2. Open and trust the repository in VS Code.
3. Run **MCP: List Servers** from the Command Palette.
4. Start `dgt-x-rate-mcp-dgt-test` or `dgt-x-rate-mcp-bccr-test`. For BCCR,
   provide a valid token when prompted.
5. Open Copilot Chat in **Agent** mode, then enable `get_usd_crc_rate` for the
   server you started.
6. Ask for the rate and name that server, for example:
   `Use get_usd_crc_rate on dgt-x-rate-mcp-bccr-test for today's USD/CRC rate`.
7. Check the returned `provider` field. If the tool is unavailable, the server
   fails to start, or it returns `isError: true`, report that failure; do not
   make a direct HTTP request to a different provider.

Server registration and tool availability are separate. If the tool is
missing, check **MCP: List Servers**, restart the intended server, and enable
its tool in the chat's tool menu. These instructions use the checked-in
workspace MCP configuration; do not assume that another MCP client has the
same servers configured.

### GitHub Copilot CLI

Copilot CLI does not read VS Code's `.vscode/mcp.json`. Register the published
server in your user configuration:

```bash
copilot mcp add dgt-x-rate-mcp -- npx -y dgt-x-rate-mcp
```

To register a local checkout instead, run `npm ci && npm run build`, then
register its `node build/src/index.js` entry point with Copilot CLI. Configuration
syntax and supported environment-variable settings are client-specific; consult
`/mcp help` in Copilot CLI if needed.

Use `/mcp list` and `/mcp get dgt-x-rate-mcp` to confirm the server and tool
are available. For BCCR, provide `BCCR_API_TOKEN` securely in the MCP server
process environment. To explicitly use the skill, type `/dgt-x-rate` followed
by your request and the configured server name.

### Other MCP clients

Configure the client's stdio server using the `mcpServers` JSON format shown
above. For a local checkout, use command `node` and argument
`build/src/index.js`; for the published package, use `npx` and arguments
`-y`, `dgt-x-rate-mcp`. Set BCCR credentials only through the client's secure
environment-variable mechanism.

## Development Scripts

| Command | Description |
| :--- | :--- |
| `npm run build` | Compiles TypeScript (`src/` and `tests/`) into `build/` |
| `npm run lint` | Runs strict ESLint checks across `src/` and `tests/` |
| `npm test` | Builds the project and runs `build/tests/**/*.spec.js` via `node:test` |
| `npm run check` | Runs linting, compilation, and unit tests in sequence |
| `npm run package:skill` | Packages `skills/dgt-x-rate/SKILL.md` as `dist/skill/dgt-x-rate.zip` |

## Provider configuration and fallback

The active JSON file is [`config/settings.json`](config/settings.json),
unless `MCP_RATE_CONFIG_PATH` points to another file. Read this file and the
MCP server's environment before saying which provider is configured; do not
infer it from the server name, skill name, or README. Environment variables
override the corresponding JSON values. This includes variables in an MCP
server entry's `env` object: for example, `"RATE_PRIMARY_PROVIDER": "dgt"` in
`.mcp.json` makes DGT primary even if `config/settings.json` says `"primary":
"bccr"`. If the MCP entry does not set that variable, the JSON setting remains
in effect. The checked-in defaults use DGT as primary and BCCR as an enabled
fallback:

| Variable | Purpose |
| :--- | :--- |
| `MCP_RATE_CONFIG_PATH` | Load provider defaults from this alternate JSON file |
| `RATE_DEBUG` | Enable request lifecycle and failure diagnostics (`true` or `false`; default `false`) |
| `RATE_PRIMARY_PROVIDER` | Override the primary provider (`dgt` or `bccr`) |
| `RATE_FALLBACK_ENABLED` | Override failover setting (`true` or `false`) |
| `RATE_FALLBACK_PROVIDER` | Override fallback provider (`dgt` or `bccr`) |
| `DGT_BASE_URL` | Override DGT API base URL |
| `BCCR_BASE_URL` | Override BCCR SDDE API base URL |
| `BCCR_API_TOKEN` | BCCR Bearer token; store it in the runtime environment only |

Set `"debug": true` in the active JSON file or set `RATE_DEBUG=true` to emit
provider request, cache, failover, and error diagnostics to stderr. Debugging
is off by default; diagnostics do not include API credentials or response bodies.

`primary` is always tried first. If that request fails and
`fallback.enabled` is `true`, the configured fallback provider is tried.
When fallback is disabled, the primary error is returned as an MCP error. If
both providers fail, the error describes both failures. The result's
`provider` says which provider actually returned the rate.

Configuration validation requires `primary` and `fallback.provider` to be
different, including when fallback is disabled. Choose a distinct fallback
provider in the JSON file or environment variables. If both are `bccr`, change
`fallback.provider` to `dgt`; fallback may remain enabled or be disabled. After
setting `BCCR_API_TOKEN` securely in the server process environment, these
overrides select BCCR primary with DGT fallback:

```bash
RATE_PRIMARY_PROVIDER=bccr RATE_FALLBACK_PROVIDER=dgt \
RATE_FALLBACK_ENABLED=true \
node build/src/index.js
```

The JSON file must contain only non-secret settings. Never put
`BCCR_API_TOKEN` in `config/settings.json`, an MCP config committed to Git,
or source control. If configuration validation fails, correct the provider
settings; the server will not silently choose another provider.

## Releases

The repository prevents direct pushes to `main` and ordinary PRs from merging
into it. Small changes are accumulated on a release branch:

1. Create `release/vMAJOR.MINOR.PATCH`, for example `release/v1.5.0`.
2. Merge feature/fix PRs into that release branch.
3. Update the package, lockfile, manifest, changelog, and canonical skill to
   the release version.
4. Merge the final `release/*` PR into `main` to create the `v<version>` tag,
   GitHub Release, and npm publication.

Use [Conventional Commits](https://www.conventionalcommits.org/) to determine
the proposed version: `fix:` or `perf:` creates a patch release, `feat:`
creates a minor release, and a breaking change creates a major release.
The highest required bump across the release branch determines the version.
The release branch name and package version must match exactly.

Release tags use the standard `v<version>` format. Older
`dgt-x-rate-mcp-v<version>` tags remain available for compatibility.

`package.json` is the canonical package version. The MCP server reads that
version for its initialize response instead of maintaining a separate value.
Keep the package lock, release manifest, changelog, and canonical skill version
synchronized with it; the README does not duplicate a current release number.

Keep `skills/dgt-x-rate/SKILL.md` synchronized with the release version and its
tool instructions and examples synchronized with `get_usd_crc_rate` whenever
its signature, response shape, or behavior changes. Keep the
`.github/skills/dgt-x-rate/` discovery entry point aligned with the canonical
skill.

To enable publishing, publish the package once, then configure its npm
**Trusted Publisher** to use GitHub Actions with organization/user `ksysctl`,
repository `mcp-x-rate-server`, and workflow filename `release.yml`. Allow
direct publishing in the trusted publisher settings. The initial npm publish
is a one-time manual step; afterward the workflow uses OIDC, so no npm token
needs to be stored in GitHub. The workflow creates the GitHub Release and tag
when a versioned release branch is merged, then publishes that tag to npm using
OIDC.

## Project Structure

```text
├── config/
│   └── settings.json             # Non-secret provider and fallback defaults
├── src/
│   ├── clients/
│   │   ├── bccrClient.ts         # Authenticated BCCR client and normalization
│   │   ├── clientLogger.ts       # Optional stderr provider diagnostics
│   │   ├── dgtClient.ts          # DGT client and normalization
│   │   └── rateClientFactory.ts  # Configured primary and optional fallback
│   ├── constants/                # Provider endpoints and shared cache TTL
│   ├── helpers/
│   │   └── getUsdToCrcRate.ts    # MCP tool result and error handling
│   ├── settings/
│   │   └── rateConfiguration.ts  # JSON validation and environment overrides
│   ├── types/                    # Shared and provider-specific API types
│   ├── api.ts                    # Public ESM package entry point
│   └── index.ts                  # MCP server registration and stdio transport
├── tests/                        # Client, configuration, factory, and MCP tests
├── .vscode/
│   └── mcp.json                  # Local DGT/BCCR test server definitions
├── .github/skills/
│   ├── dgt-x-rate/SKILL.md       # Copilot-discoverable skill entry point
│   └── test-mcp/SKILL.md         # Live MCP smoke-test steps
├── skills/
│   └── dgt-x-rate/
│       └── SKILL.md              # Canonical skill; package with npm run package:skill
├── AGENTS.md                     # Repository-wide coding and rate-use instructions
└── package.json
```
