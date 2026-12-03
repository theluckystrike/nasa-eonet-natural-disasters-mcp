# nasa-eonet-natural-disasters-mcp

Live NASA Earth Observatory Natural Event Tracker (EONET v3) API over Model Context Protocol (MCP). Insurance risk analysts, logistics dispatchers, supply-chain ops teams, and emergency planners can track active wildfires, severe storms, volcanic activity, floods, and regional hazards with zero API keys and zero sign-up. It connects right away.

## Hosted endpoint

Point any Streamable HTTP MCP client at the free hosted Cloudflare Worker endpoint.

```text
https://nasa-eonet-natural-disasters-mcp.lipmichal.workers.dev/mcp
```

## Available tools

| Tool | Purpose |
| --- | --- |
| `list_open_events` | List active natural disaster events from NASA EONET with optional trailing-days and source filters |
| `search_events_by_category` | Filter NASA EONET events by category such as wildfires, severeStorms, volcanoes, or floods |
| `get_event_details` | Retrieve full metadata, source links, and observation timeline for an EONET event ID |
| `list_event_categories` | List official NASA EONET natural disaster categories and descriptions |
| `search_events_by_bbox` | Search active or closed natural events inside a geographic bounding box |

## Client configuration

Add the remote URL to Claude Desktop, Cursor, or VS Code MCP settings.

```json
{
  "mcpServers": {
    "nasa-eonet-natural-disasters": {
      "url": "https://nasa-eonet-natural-disasters-mcp.lipmichal.workers.dev/mcp"
    }
  }
}
```

## Run locally over stdio

You can also run the server locally on Node 20 or newer over stdio.

```bash
npm install
npm run build
npm start
```

## Compliance and reliability

Every upstream request queries `eonet.gsfc.nasa.gov/api/v3` with a polite `User-Agent` header (`mcpstamp-eonet/1.0 (hello@mcpstamp.com)`) and automatic retry on transient network or 5xx errors. Cloudflare edge caching applies only to HTTP 2xx responses, so upstream faults don't linger in cache. All five tools declare read-only, non-destructive, idempotent, open-world annotations, and the Worker negotiates protocol version `2026-07-28` down to the SDK version cleanly.

## More MCP Servers and Readiness Check

This server belongs to the public MCP directory maintained by MCPStamp and Zovo.

- [Free live-data MCP directory](https://www.mcpstamp.com/free-servers/) with hosted keyless endpoints and client setup guides.
- [Free MCP readiness checker](https://www.mcpstamp.com/check/) to score any MCP server for Claude, ChatGPT, and registry submission.
- [MCP Readiness Audit ($490)](https://www.mcpstamp.com/services/#audit) for teams shipping a production server who want a hands-on security, schema, and store review.
- [Zovo Pro MCP Bundle ($39 one-time)](https://mcp.zovo.one/buy/bundle?src=gh.nasa-eonet-natural-disasters-mcp) with hosted commercial servers and priority endpoints.
