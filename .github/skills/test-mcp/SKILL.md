---
name: test-mcp
description: >-
  Build and smoke-test this repository's Costa Rica exchange-rate MCP server
  from VS Code GitHub Copilot using real DGT or BCCR API requests.
---

# Test the exchange-rate MCP server

Use this skill to smoke-test the local MCP server from VS Code GitHub Copilot.
The test calls a real upstream provider; it is not a mocked unit test.

## Prepare the local MCP servers

1. Run `npm run build` at the repository root. The VS Code MCP configuration
   launches the built local server at `build/src/index.js`.
2. Open and trust the repository workspace in VS Code.
3. Run **MCP: List Servers** from the Command Palette, then start or restart
   the server to test:
   - `dgt-x-rate-mcp-dgt-test` makes a real request to DGT.
   - `dgt-x-rate-mcp-bccr-test` prompts for a BCCR token and makes a real
     request to BCCR.
4. Open Copilot Chat in **Agent** mode and enable `get_usd_crc_rate` for the
   exact server being tested. Test one provider server at a time to avoid
   confusing identically named tools.

The workspace configuration disables fallback so a successful result proves
that the selected provider answered. VS Code prompts for `BCCR_API_TOKEN`
using a password input when starting the BCCR server; the credential is not
stored in `.vscode/mcp.json` or `config/settings.json`.

## Make a live request

Call `get_usd_crc_rate` without arguments to request the current official
USD/CRC rates from the selected provider. Do not pass a historical date for
this smoke test. Confirm the result contains the current Costa Rica date,
`provider`, `bid`, and `selling`. The `provider` value must match the selected
test server (`dgt` or `bccr`).

If BCCR rejects the request, report the authentication/API error as a failed
BCCR smoke test. Fallback is disabled in both test-server configurations, so
do not treat the error as success or silently switch providers. The DGT server
can be tested independently without a BCCR token.

## Report the result

State which provider server was called and whether the live request succeeded.
On success, report the returned date and rates. On failure, include the
reported MCP error without inventing or substituting rate values.
