# Wigolo upstream

This package vendors the current Wigolo implementation for direct, in-process use.

- Source: <https://github.com/2233admin/wigolo>
- Commit: `b3ccf92be3ac15ce3ad5a439be11777d992996a3`
- Copied: 2026-08-04
- Upstream version: `0.2.1`
- License: `AGPL-3.0-only` (see `LICENSE`)

`src/embedded.ts` is the next-forge integration entry point. It calls the upstream
tool handlers directly; it does not start the Wigolo CLI, MCP server, or a child
process.
