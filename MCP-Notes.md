# MCP Notes: when the `ide_*` tools are missing

Read this file only when the `ide_*` tools (WebStorm IDE Index MCP server) are not available in the current session. `AGENTS.md` links here from its Execution Rule.

The `ide_*` tools come from the **IDE Index MCP Server** plugin in WebStorm, not from the built-in JetBrains MCP server. The Cline MCP config lives outside the repo (`~/.cline/data/settings/cline_mcp_settings.json`), so it must be set up once per machine and re-checked when moving between machines (work, home) or after a WebStorm update.

## Fix steps

1. **WebStorm must be running** with this project open and the **IDE Index MCP Server** plugin enabled.
2. **Find the live URL.** WebStorm shows a startup notification, "MCP Server started at http://127.0.0.1:<port>/index-mcp/streamable-http". The same line is in `idea.log` ("Starting MCP Server on 127.0.0.1:<port>"). The port is an IDE-specific default (29173 for WebStorm here), but it can differ per machine if it was changed in the plugin settings or the port was taken. Do not assume it.
3. **Match the Cline config to that URL.** The `jetbrains-webstorm` entry must look like this, with `<port>` taken from step 2:

    ```json
    "jetbrains-webstorm": {
      "url": "http://127.0.0.1:<port>/index-mcp/streamable-http",
      "type": "streamableHttp",
      "disabled": false,
      "autoApprove": []
    }
    ```

    If streamable HTTP will not connect, the legacy fallback is `"type": "sse"` with the URL `http://127.0.0.1:<port>/index-mcp/sse`.
4. **Reconnect.** Toggle the server off and on in Cline's MCP Servers panel, then **start a new task**. Tools are listed when a session starts, so a running session never picks up a fixed config.
5. **Verify** by running `ide_index_status` or `ide_diagnostics` on any file.

## Common failures

- `SSE error: Unable to connect` in the config means nothing is listening on that port. A stale port (for example the built-in server's 64342) is the usual cause, so redo steps 2 and 3.
- A 404 means the right port with the wrong path. The path must start with `/index-mcp/`.
- A 401 means that port belongs to the built-in JetBrains MCP server, which needs auth and does not provide the `ide_*` tools.
- Several projects open in WebStorm share one server, so pass `project_path` when a tool asks for it.

## Avoiding per-machine edits

Set the same explicit port in the plugin's settings on each machine, so the Cline config never needs to change.

## Until the tools are connected

Follow the Execution Rule in `AGENTS.md`: say the tools are unavailable and ask before falling back to generic search.
