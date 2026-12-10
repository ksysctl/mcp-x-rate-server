---
name: dgt-x-rate
description: >-
  Fetches Costa Rica's official USD to CRC exchange rates, including bid
  (compra) and selling (venta), from the configured Ministerio de Hacienda /
  DGT or BCCR API for accounting, Hacienda electronic invoicing (v4.3/v4.4),
  and currency conversion.
# x-release-please-start-version
version: "1.8.0"
# x-release-please-end
metadata:
  requirements: "Requires the dgt-x-rate-mcp MCP server, launched with npx -y dgt-x-rate-mcp."
  outbound_http: "Requests go only to the configured DGT and/or BCCR API endpoints."
---

# Costa Rica USD/CRC exchange rate

Use the `get_usd_crc_rate` tool from the `dgt-x-rate-mcp` MCP server to retrieve
official USD-to-CRC rates. The tool returns the configured provider's bid
(`compra`) and selling (`venta`) rates as CRC per USD, plus the provider that
actually returned them. This skill is specifically for the MCP tool; for
direct JavaScript client usage, follow the README's direct-client instructions.
Do not estimate, recalculate, query an upstream URL directly, or substitute a
different provider for an MCP result.

## Set up the MCP server

Configure your MCP-compatible client to launch the published server through
npx:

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

The server uses stdio for MCP communication. Provider selection, fallback
behavior, and endpoint URLs are controlled by `config/settings.json` or its
`MCP_RATE_CONFIG_PATH` replacement. Environment variables can override the
JSON configuration, including variables supplied in the MCP server entry's
`env` object. For example, `"RATE_PRIMARY_PROVIDER": "dgt"` in `.mcp.json`
makes DGT primary even if `config/settings.json` says `"primary": "bccr"`.
If the MCP entry does not set that variable, the JSON setting remains in
effect, so the JSON file alone does not always describe the running server.
BCCR requires a Bearer token in the `BCCR_API_TOKEN` environment variable;
keep the token out of configuration files and source control. The tool result
includes `provider`; report that value rather than assuming the provider from
the skill name or JSON file.

The configured primary provider is tried first. If it fails and
`fallback.enabled` is `true`, the configured fallback is tried. If fallback is
disabled, report the primary error. If both requests fail, report the
combined error. Never make a separate DGT or BCCR request to replace a failed
MCP call.

To select a provider, configure the MCP server—not the wording of the request.
The server reads `config/settings.json` (or `MCP_RATE_CONFIG_PATH`) and
applies `RATE_PRIMARY_PROVIDER`, `RATE_FALLBACK_ENABLED`, and
`RATE_FALLBACK_PROVIDER` overrides. Its fallback provider must differ from its
primary provider, even when fallback is disabled; otherwise the server fails
configuration validation. Check the returned `provider` field to confirm the
API used for that request.

### VS Code (GitHub Copilot)

1. Open and trust this repository in VS Code. Its `.vscode/mcp.json` contains
   separate local DGT and BCCR test servers, each with fallback disabled. The
   BCCR server prompts for its token using a password input; no token is
   stored in the file.
2. Run `npm ci` and `npm run build` at the repository root.
3. From the Command Palette, run **MCP: List Servers** to see registered
   servers and their status.
4. Start or restart the selected server and confirm that it is running. Use
   `dgt-x-rate-mcp-bccr-test` for BCCR or `dgt-x-rate-mcp-dgt-test` for DGT.
5. Open Copilot Chat in Agent mode and enable `get_usd_crc_rate` in the chat
   tools/configuration menu.
6. Test it with:
   `Use get_usd_crc_rate on dgt-x-rate-mcp-bccr-test for today's official USD/CRC rates`.

Server registration is not the same as tool selection for a chat. If VS Code
shows the server as enabled but the agent cannot see the tool, list/restart
the server and explicitly enable or request the tool. Check the returned
`provider` field to confirm which API supplied the rate. The test servers
disable fallback, so an error from the chosen server is a failed request and
must not be replaced with a direct request to the other API.

For a published-package server instead of the local test servers, follow the
VS Code setup steps in the repository README and configure the `servers`
format used by VS Code. The generic `mcpServers` example above is for MCP
clients that use that configuration format; do not paste it unchanged into
`.vscode/mcp.json`.

### GitHub Copilot CLI

Register the server in your user configuration with
`copilot mcp add dgt-x-rate-mcp -- npx -y dgt-x-rate-mcp`. Then inspect it
with `/mcp list` and `/mcp get dgt-x-rate-mcp`. In a trusted checkout, confirm
the skill appears in `/skills list`; invoke it as `/dgt-x-rate` and name the
server whose configuration you intend to use.

Alternatively, add it to the workspace's `.mcp.json` using the
`mcpServers` format above. Copilot CLI does not read VS Code's
`.vscode/mcp.json`; workspace MCP configuration is loaded only when the folder
is trusted.

### Skill versus explicit MCP tool

This skill tells an agent how to choose, call, and interpret
`get_usd_crc_rate`. It requires the MCP server to be running, but it does not
install or start the server.

For a reproducible request, name the exact configured server:
`Use get_usd_crc_rate on dgt-x-rate-mcp-bccr-test for today's official Costa Rica USD/CRC rates`.

The skill does not register or start an MCP server. Before calling the tool,
confirm that the chosen server is registered, running, and has the tool enabled
for this chat. If no server/tool is available, say so; do not silently make a
direct API request instead. The MCP result's `provider` field is authoritative
for the source of a successful response.

## Choose the date

- For the rate available now, call `get_usd_crc_rate` without `date`. The
  server determines the current date using the `America/Costa_Rica` timezone;
  include the returned `date` when reporting the rate.
- For a historical or explicitly requested date, pass `date` as `YYYY-MM-DD`.
  The server calls the historical endpoint with both `d` and `h` set to that
  same date. Interpret dates in Costa Rica local business context
  (`America/Costa_Rica`). For example, use `"2026-11-21"`, not a localized
  date string.

## Interpret and apply the rates

- `bid` is the configured provider's `compra` rate: the CRC amount at which
  dollars are bought.
- `selling` is the configured provider's `venta` rate: the CRC amount at which
  dollars are sold.
- For a USD electronic invoice submitted to Hacienda, use the official
  reference selling (`venta`) rate applicable to the invoice date as the
  conversion reference. Do not use `bid` in its place. Confirm invoice-version
  and transaction-specific requirements with current Hacienda guidance or
  your accounting professional; this tool does not determine tax treatment.
- A requested rate may be unavailable on weekends, holidays, or for dates
  without published data. Do not assume a prior business day's rate applies
  and do not silently substitute another date. Report the returned date and
  ask whether the user wants a different date or an explicitly identified
  latest available rate.

## Handle errors

If the MCP result has `isError: true`, explain the error and do not present a
rate as successful. A missing historical entry or an upstream/API failure can
prevent retrieval. Do not invent a value or repeatedly retry a persistent
failure; ask the user to retry later or specify another date when appropriate.

## Example requests and responses

Prompt for today's rate:

> What are today's official USD/CRC compra and venta rates?

Call `get_usd_crc_rate` with no arguments. A successful response contains JSON
like:

```json
{
  "date": "2026-11-20",
  "currency": "USD",
  "targetCurrency": "CRC",
  "provider": "bccr",
  "bid": 505.12,
  "selling": 511.45
}
```

Prompt for a historical date:

> Get the official USD/CRC rate for 2026-11-19 for an invoice conversion.

Call `get_usd_crc_rate` with `{"date":"2026-11-19"}`. For example, the
successful result is:

```json
{
  "date": "2026-11-19",
  "currency": "USD",
  "targetCurrency": "CRC",
  "provider": "bccr",
  "bid": 505.12,
  "selling": 511.45
}
```

For invoicing, report and use `selling` as the reference rate, and preserve
the response date. Values above illustrate the response shape only; always
use the live tool result.
