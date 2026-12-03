// Tool registry shared by the stdio and Cloudflare Worker entries.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  getEventDetails,
  InputError,
  listEventCategories,
  listOpenEvents,
  REPO,
  searchEventsByBbox,
  searchEventsByCategory,
} from './core.js';
import type { FetchText } from './types.js';

export const VERSION = '1.0.0';

export const META = {
  alias: 'nasa-eonet-natural-disasters',
  metaDescription:
    'Live NASA EONET v3 natural disaster tracking for active wildfires, severe storms, volcanic eruptions, event categories, and geographic hazard bounding boxes over MCP.',
  intro:
    'Live NASA Earth Observatory Natural Event Tracker (EONET v3) feeds for active wildfires, storms, volcanoes, sea ice, and regional disaster monitoring.',
};

export const TOOL_INFO = [
  {
    name: 'list_open_events',
    blurb: 'List currently active natural disaster events from NASA EONET with optional trailing-days and source filters.',
  },
  {
    name: 'search_events_by_category',
    blurb: 'Filter NASA EONET events by hazard category such as wildfires, severeStorms, volcanoes, or floods.',
  },
  {
    name: 'get_event_details',
    blurb: 'Fetch full metadata, source links, and geometry observation timeline for a specific EONET event ID.',
  },
  {
    name: 'list_event_categories',
    blurb: 'List all official NASA EONET natural disaster categories with descriptions.',
  },
  {
    name: 'search_events_by_bbox',
    blurb: 'Search NASA EONET natural hazards inside a geographic bounding box (min_lon, min_lat, max_lon, max_lat).',
  },
];

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

function ok(data: Record<string, unknown> & { summary: string }) {
  return {
    content: [{ type: 'text' as const, text: `${data.summary}\n\n${JSON.stringify(data, null, 2)}` }],
    structuredContent: data,
  };
}

function fail(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return {
    isError: true,
    content: [{ type: 'text' as const, text: `${e instanceof InputError ? 'Error' : 'Upstream NASA EONET API error'}: ${msg}` }],
  };
}

const wrap = <A>(fn: (a: A) => Promise<Record<string, unknown> & { summary: string }>) => async (a: A) => {
  try {
    return ok(await fn(a));
  } catch (e) {
    return fail(e);
  }
};

export function createServer(fetchText: FetchText): McpServer {
  const server = new McpServer({ name: REPO, version: VERSION });

  server.registerTool(
    'list_open_events',
    {
      title: 'List open NASA EONET events',
      description: 'List active natural disaster events from NASA EONET v3 with optional trailing-days and data-source filters.',
      inputSchema: {
        days: z.number().int().min(1).max(365).optional().describe('Optional trailing window in days (1 to 365).'),
        limit: z.number().int().min(1).max(50).optional().describe('Maximum events to return (default 15).'),
        source: z.string().optional().describe('Optional NASA EONET source ID filter (e.g. "InciWeb", "JTWC").'),
      },
      annotations: { title: 'List open NASA EONET events', ...RO },
    },
    wrap((a: any) => listOpenEvents(fetchText, a))
  );

  server.registerTool(
    'search_events_by_category',
    {
      title: 'Search NASA EONET events by category',
      description: 'Query NASA EONET natural events by category ID (wildfires, severeStorms, volcanoes, seaLakeIce, floods, drought, earthquakes).',
      inputSchema: {
        category: z.string().min(2).describe('EONET category ID (e.g. "wildfires", "severeStorms", "volcanoes").'),
        status: z.enum(['open', 'closed', 'all']).optional().describe('Event status filter (default "open").'),
        days: z.number().int().min(1).max(365).optional().describe('Optional trailing window in days.'),
        limit: z.number().int().min(1).max(50).optional().describe('Maximum events to return (default 15).'),
      },
      annotations: { title: 'Search NASA EONET events by category', ...RO },
    },
    wrap((a: any) => searchEventsByCategory(fetchText, a))
  );

  server.registerTool(
    'get_event_details',
    {
      title: 'Get NASA EONET event details',
      description: 'Retrieve full details, source links, and chronological coordinate observations for a NASA EONET event ID.',
      inputSchema: {
        event_id: z.string().min(4).describe('NASA EONET event ID (e.g. "EONET_26791").'),
      },
      annotations: { title: 'Get NASA EONET event details', ...RO },
    },
    wrap((a: any) => getEventDetails(fetchText, a))
  );

  server.registerTool(
    'list_event_categories',
    {
      title: 'List NASA EONET categories',
      description: 'List all official NASA EONET natural disaster categories with IDs and descriptions.',
      inputSchema: {
        query: z.string().optional().describe('Optional keyword filter against category ID, title, or description.'),
      },
      annotations: { title: 'List NASA EONET categories', ...RO },
    },
    wrap((a: any) => listEventCategories(fetchText, a))
  );

  server.registerTool(
    'search_events_by_bbox',
    {
      title: 'Search NASA EONET events by bounding box',
      description: 'Find active or historical NASA EONET natural disasters inside a geographic bounding box.',
      inputSchema: {
        min_lon: z.number().min(-180).max(180).describe('Western longitude bound (-180 to 180).'),
        min_lat: z.number().min(-90).max(90).describe('Southern latitude bound (-90 to 90).'),
        max_lon: z.number().min(-180).max(180).describe('Eastern longitude bound (-180 to 180).'),
        max_lat: z.number().min(-90).max(90).describe('Northern latitude bound (-90 to 90).'),
        status: z.enum(['open', 'closed', 'all']).optional().describe('Event status filter (default "open").'),
        days: z.number().int().min(1).max(365).optional().describe('Optional trailing window in days.'),
        limit: z.number().int().min(1).max(50).optional().describe('Maximum events to return (default 15).'),
      },
      annotations: { title: 'Search NASA EONET events by bounding box', ...RO },
    },
    wrap((a: any) => searchEventsByBbox(fetchText, a))
  );

  return server;
}
