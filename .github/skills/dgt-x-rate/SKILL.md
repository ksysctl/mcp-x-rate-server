---
name: dgt-x-rate
description: >-
  Get official Costa Rican USD/CRC rates using this repository's configured
  exchange-rate MCP server. Follow the canonical instructions in
  skills/dgt-x-rate/SKILL.md.
---

# Costa Rica USD/CRC MCP skill

Before handling a rate request, read and follow the repository's canonical
instructions in [`skills/dgt-x-rate/SKILL.md`](../../../skills/dgt-x-rate/SKILL.md).

Use the configured `get_usd_crc_rate` MCP tool; do not call DGT or BCCR
endpoints directly, guess the provider, or silently switch providers. Report
the tool's returned `provider` field. If the MCP tool is unavailable or
returns an error, report that rather than substituting another source.

The MCP server's environment overrides `config/settings.json`, including
values supplied in an MCP entry's `env` object. For example,
`RATE_PRIMARY_PROVIDER=dgt` makes DGT primary even if the JSON file says
`"primary": "bccr"`. Report the actual `provider` returned by the tool.
