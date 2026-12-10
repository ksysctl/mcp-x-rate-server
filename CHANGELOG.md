# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com),
and this project adheres to [Semantic Versioning](https://semver.org).

## [Unreleased]

## [1.8.0](https://github.com/ksysctl/mcp-x-rate-server/compare/v1.7.5...v1.8.0)

### Added

- Expose a typed ESM API for direct USD/CRC rate lookups, including date-specific BCCR selling rates, alongside the MCP executable.

## [1.7.5](https://github.com/ksysctl/mcp-x-rate-server/compare/v1.7.0...v1.7.5) (2026-12-05)

### Features

- Add explicit behavioral annotations to the `get_usd_crc_rate` MCP tool.
- Add npm package metadata and automated Release Please/npm publishing workflow.

### Changed

- Centralize currency, provider, date, rate-limit, and BCCR API identifiers.
- Route feature and fix pull requests through the active release branch and keep release PR merges manual.
- Standardize Release Please tags to `v<version>` and shorten generated release PR titles.
- Synchronize `skills/dgt-x-rate/SKILL.md` with package releases.
- Protect `main` and require `release/*` or Release Please PR sources.
- Publish GitHub releases directly when versioned release branches merge.
- Improve MCP end-to-end test coverage and ESLint configuration.

### Fixed

- Restrict automated releases to authorized release branch or Release Please merges.
- Build release output before publishing and allow manual retries for an existing release tag.

### Documentation

- Add a `create-pr` skill for creating regular pull requests.

## [1.7.0](https://github.com/ksysctl/mcp-x-rate-server/compare/v1.4.3...v1.7.0) (2026-12-05)


### Features

* add BCCR rate provider and failover ([#29](https://github.com/ksysctl/mcp-x-rate-server/issues/29)) ([75d594b](https://github.com/ksysctl/mcp-x-rate-server/commit/75d594bc8384df0e7fb8776c5c5cc81a73e918e0))

## [1.4.3](https://github.com/ksysctl/mcp-x-rate-server/compare/v1.4.2...v1.4.3) (2026-11-23)


### Bug Fixes

* gate Release Please on release merges ([2bb7a4a](https://github.com/ksysctl/mcp-x-rate-server/commit/2bb7a4a00b6ef820a6fb3b55ac8545d676078fc9))
* gate Release Please on release merges ([#25](https://github.com/ksysctl/mcp-x-rate-server/issues/25)) ([6279ed8](https://github.com/ksysctl/mcp-x-rate-server/commit/6279ed8046028ed0a2484d20e5577de87140957a))

## [1.4.2](https://github.com/ksysctl/mcp-x-rate-server/compare/v1.4.1...v1.4.2) (2026-11-23)


### Bug Fixes

* detect release version from branch name ([#21](https://github.com/ksysctl/mcp-x-rate-server/issues/21)) ([208f6f0](https://github.com/ksysctl/mcp-x-rate-server/commit/208f6f0484aac6d4c19e7c657c6b66e90acc9428))
* detect release version from branch name ([#22](https://github.com/ksysctl/mcp-x-rate-server/issues/22)) ([2694ec9](https://github.com/ksysctl/mcp-x-rate-server/commit/2694ec93289e4d23325a7c9a9cacd2c6c9947428))

## [1.4.1](https://github.com/ksysctl/mcp-x-rate-server/compare/v1.4.0...v1.4.1) (2026-11-23)


### Bug Fixes

* use ESLint defineConfig helper ([#19](https://github.com/ksysctl/mcp-x-rate-server/issues/19)) ([f53cc4b](https://github.com/ksysctl/mcp-x-rate-server/commit/f53cc4b50c4392f141ee6c5b4896ab1c4d001342))

## [1.4.0](https://github.com/ksysctl/mcp-x-rate-server/compare/dgt-x-rate-mcp-v1.3.0...dgt-x-rate-mcp-v1.4.0) (2026-11-22)


### Features

* add DGT USD to CRC MCP server ([4472b3d](https://github.com/ksysctl/mcp-x-rate-server/commit/4472b3d41dfa54ca38a6e95dc5ab9c83dfbc14bf))
* assign PRs and improve npm release workflow ([fd1bcce](https://github.com/ksysctl/mcp-x-rate-server/commit/fd1bcce487bb2595f880cfbf2874af52f58a88ef))
* assign pull requests to ksysctl by default ([71a21b1](https://github.com/ksysctl/mcp-x-rate-server/commit/71a21b157d9598bcdb4fbb9a038f2562f48ae410))
* automate npm package releases ([#6](https://github.com/ksysctl/mcp-x-rate-server/issues/6)) ([4458dfc](https://github.com/ksysctl/mcp-x-rate-server/commit/4458dfcaf8a353159195851ad6c316e042acb70a))
* prepare 1.3.0 release ([#13](https://github.com/ksysctl/mcp-x-rate-server/issues/13)) ([8e99687](https://github.com/ksysctl/mcp-x-rate-server/commit/8e99687e9d0067f765324ceef39d744011af996c))


### Bug Fixes

* support npm release retries ([bdcc56f](https://github.com/ksysctl/mcp-x-rate-server/commit/bdcc56f560e57e9828625520f8cbb97d1b306463))
* support npm release retries ([#9](https://github.com/ksysctl/mcp-x-rate-server/issues/9)) ([c07ac21](https://github.com/ksysctl/mcp-x-rate-server/commit/c07ac2153d5804aaad2e3c41085a4cddb2b1aa8f))
* use default Release Please config filename ([#7](https://github.com/ksysctl/mcp-x-rate-server/issues/7)) ([082bc23](https://github.com/ksysctl/mcp-x-rate-server/commit/082bc231058dddafb3a05bbfa01d23af37037779))

## [1.3.0] - 2026-11-22

### Added

- Add the `dgt-x-rate` Agent Skill with VS Code and Copilot CLI setup guidance.
- Add a `package:skill` script to package the skill for upload.

### Fixed

- Update DGT API requests to use the official `api.hacienda.go.cr/indicadores/tc/dolar` endpoints.

## [1.2.0](https://github.com/ksysctl/mcp-x-rate-server/compare/dgt-x-rate-mcp-v1.1.1...dgt-x-rate-mcp-v1.2.0) (2026-11-22)


### Features

* assign PRs and improve npm release workflow ([fd1bcce](https://github.com/ksysctl/mcp-x-rate-server/commit/fd1bcce487bb2595f880cfbf2874af52f58a88ef))
* assign pull requests to ksysctl by default ([71a21b1](https://github.com/ksysctl/mcp-x-rate-server/commit/71a21b157d9598bcdb4fbb9a038f2562f48ae410))

## [1.1.1](https://github.com/ksysctl/mcp-x-rate-server/compare/dgt-x-rate-mcp-v1.1.0...dgt-x-rate-mcp-v1.1.1) (2026-11-22)


### Bug Fixes

* support npm release retries ([#9](https://github.com/ksysctl/mcp-x-rate-server/issues/9)) ([c07ac21](https://github.com/ksysctl/mcp-x-rate-server/commit/c07ac2153d5804aaad2e3c41085a4cddb2b1aa8f))

## [1.1.0](https://github.com/ksysctl/mcp-x-rate-server/compare/dgt-x-rate-mcp-v1.0.0...dgt-x-rate-mcp-v1.1.0) (2026-11-22)


### Features

* add DGT USD to CRC MCP server ([4472b3d](https://github.com/ksysctl/mcp-x-rate-server/commit/4472b3d41dfa54ca38a6e95dc5ab9c83dfbc14bf))
* automate npm package releases ([#6](https://github.com/ksysctl/mcp-x-rate-server/issues/6)) ([4458dfc](https://github.com/ksysctl/mcp-x-rate-server/commit/4458dfcaf8a353159195851ad6c316e042acb70a))


### Bug Fixes

* use default Release Please config filename ([#7](https://github.com/ksysctl/mcp-x-rate-server/issues/7)) ([082bc23](https://github.com/ksysctl/mcp-x-rate-server/commit/082bc231058dddafb3a05bbfa01d23af37037779))

## [1.0.0] - 2026-11-22

### Fixed
- Improve ESLint verification with vertical-spacing rules and clean formatting across the DGT client and MCP helper.

### Documentation
- Add JSDoc to exported APIs and document the JSDoc maintenance requirement.
- Correct the README API host and project structure.

### Changed
- Refactor the DGT client into an instance-based API with isolated 15-minute caches and shared MCP helpers.
- Upgrade GitHub Actions to Node 24-compatible versions and run CI on Node.js 24.

## - 2026-11-21

### Added
- MCP server (`dgt-x-rate-mcp`) over `stdio` transport using `@modelcontextprotocol/sdk`.
- `get_usd_crc_rate` tool to fetch current and historical USD to CRC bid (*compra*) and selling (*venta*) exchange rates from Costa Rica's DGT / Ministerio de Hacienda API.
- `dgtClient` HTTP client with 15-minute in-memory TTL caching and `America/Costa_Rica` timezone fallback.
- Strict TypeScript configuration, ESLint (`strictTypeChecked`) rules, and unit tests via `node:test`.
- Project documentation (`README.md`), Copilot instructions (`AGENTS.md`), and custom development/release skills.
