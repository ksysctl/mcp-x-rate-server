# Project Instructions: Costa Rica Exchange Rate MCP Server

## Stack & Commands
- **Runtime**: Node.js >= 22, TypeScript (`strict`, `noUncheckedIndexedAccess`, `Node16` modules).
- **MCP SDK**: `@modelcontextprotocol/sdk` (`McpServer` + `StdioServerTransport`).
- **Build**: `npm run build` (outputs to `build/src/index.js`).
- **Lint**: `npm run lint` (ESLint `strictTypeChecked`).
- **Test**: `npm test` (builds first, then runs `node --test` on `build/tests/**/*.spec.js`).
- **Full Verification**: Always run `npm run check` before finishing any task.

## TypeScript & Best Practices Rules
- **No `any` or unsafe assertions**: Narrow `unknown` payloads properly; avoid `as` casts unless validated.
- **Explicit return types**: Always declare return types on exported functions.
- **Type-only imports**: Use `import type { ... }` for types and interfaces.
- **Relative `.js` extensions**: All local imports in `src/` and `tests/` must end with `.js` (e.g., `./clients/dgtClient.js`).
- **Timezone**: Always use `America/Costa_Rica` when deriving local current dates.
- **JSDoc**: When changing code, update its existing JSDoc. If JSDoc is missing from the relevant exported class, function, method, or type, add it.
- **Always**: follow the formatting and vertical spacing rules defined in the `check-and-fix` skill before finishing any code generation or modification.

## MCP & Provider Rules
- **Never use `console.log()`**: `stdout` is reserved for JSON-RPC frames. Use `console.error()` only (enforced by ESLint `no-console`).
- **Provider clients**: Implement and maintain upstream API behavior in `src/clients/`. Keep provider-specific parsing in its client; both clients must normalize results to the shared `ExchangeRateResult` shape in `src/types/base.ts`.
- **Provider selection and failover**: Use `src/clients/rateClientFactory.ts` to select the configured primary provider and optional fallback. Preserve DGT as the default primary and leave fallback disabled unless configuration enables it.
- **Provider caching**: Keep in-memory TTL caching in each provider client to avoid redundant upstream API calls.
- **BCCR authentication**: Send the SDDE API credential as a Bearer token from `BCCR_API_TOKEN`. The default is empty; never save credentials in `config/rate-config.json` or commit them.
- **Configuration precedence**: `config/rate-config.json` supplies non-secret provider and fallback defaults. `src/settings/rateConfiguration.ts` validates it and applies environment overrides; preserve support for `MCP_RATE_CONFIG_PATH`, `RATE_PRIMARY_PROVIDER`, `RATE_FALLBACK_ENABLED`, `RATE_FALLBACK_PROVIDER`, `DGT_BASE_URL`, `BCCR_BASE_URL`, and `BCCR_API_TOKEN`.
- **Graceful tool errors**: Catch errors inside MCP tool handlers and return `{ content: [{ type: "text", text: "..." }], isError: true }`.
- **Unit tests required**: Every new client method or tool change must include mocked unit tests in `tests/`.

## Project Structure

```text
├── config/
│   └── rate-config.json          # Non-secret provider and fallback defaults
├── src/
│   ├── clients/
│   │   ├── bccrClient.ts         # BCCR SDDE API client and response normalization
│   │   ├── dgtClient.ts          # DGT API client and response normalization
│   │   └── rateClientFactory.ts # Configured primary provider and optional fallback
│   ├── constants/
│   │   ├── base.ts               # Shared cache TTL
│   │   ├── bccr.ts               # BCCR API defaults
│   │   └── dgt.ts                # DGT API defaults
│   ├── helpers/
│   │   └── getUsdToCrcRate.ts   # MCP tool result handling
│   ├── settings/
│   │   └── rateConfiguration.ts # Validated JSON settings and environment overrides
│   ├── types/
│   │   ├── base.ts               # Shared client, rate, provider, and config types
│   │   ├── bccr.ts               # BCCR response types
│   │   └── dgt.ts                # DGT response types
│   └── index.ts                  # MCP server and stdio transport
└── tests/                        # Provider, configuration, factory, and MCP tests
```

## Agent Skill

Keep `skills/dgt-x-rate/SKILL.md` synchronized with the package version whenever a release is made, and update its tool instructions and examples whenever the `get_usd_crc_rate` signature changes.
