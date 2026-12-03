import type { FetchText } from './types.js';

export const REPO = 'nasa-eonet-natural-disasters-mcp';
export const BASE_URL = 'https://eonet.gsfc.nasa.gov/api/v3';
export const BUNDLE_URL = `https://mcp.zovo.one/buy/bundle?src=gh.${REPO}`;
export const CHECK_URL = 'https://www.mcpstamp.com/check/';
export const SERVICES_URL = 'https://www.mcpstamp.com/services/#audit';
export const FREE_SERVERS_URL = 'https://www.mcpstamp.com/free-servers/';

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputError';
  }
}

interface EonetGeometry {
  magnitudeValue?: number | null;
  magnitudeUnit?: string | null;
  date?: string;
  type?: string;
  coordinates?: unknown;
}

interface EonetEvent {
  id: string;
  title?: string;
  description?: string | null;
  link?: string;
  closed?: string | null;
  categories?: Array<{ id?: string; title?: string }>;
  sources?: Array<{ id?: string; url?: string }>;
  geometry?: EonetGeometry[];
}

interface EonetCategory {
  id: string;
  title?: string;
  link?: string;
  description?: string;
  layers?: string;
}

function summarizeEvent(ev: EonetEvent) {
  const geoms = Array.isArray(ev.geometry) ? ev.geometry : [];
  const latest = geoms.length ? geoms[geoms.length - 1] : null;
  return {
    id: ev.id,
    title: ev.title ?? '',
    description: ev.description ?? null,
    status: ev.closed ? 'closed' : 'open',
    closed_at: ev.closed ?? null,
    categories: (ev.categories ?? []).map((c) => ({ id: c.id ?? '', title: c.title ?? '' })),
    sources: (ev.sources ?? []).map((s) => ({ id: s.id ?? '', url: s.url ?? '' })),
    latest_observation: latest
      ? {
          date: latest.date ?? null,
          type: latest.type ?? null,
          coordinates: latest.coordinates ?? null,
          magnitude_value: latest.magnitudeValue ?? null,
          magnitude_unit: latest.magnitudeUnit ?? null,
        }
      : null,
    observation_count: geoms.length,
    link: ev.link ?? `${BASE_URL}/events/${ev.id}`,
  };
}

export async function listOpenEvents(
  fetchText: FetchText,
  args: { days?: number; limit?: number; source?: string }
): Promise<Record<string, unknown> & { summary: string }> {
  const limit = Math.min(Math.max(args.limit ?? 15, 1), 50);
  const params = new URLSearchParams({ status: 'open', limit: String(limit) });
  if (args.days !== undefined) {
    if (!Number.isInteger(args.days) || args.days < 1 || args.days > 365) {
      throw new InputError('days must be an integer between 1 and 365.');
    }
    params.set('days', String(args.days));
  }
  if (args.source?.trim()) {
    params.set('source', args.source.trim());
  }
  const url = `${BASE_URL}/events?${params.toString()}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 600 })) as { events?: EonetEvent[] };
  const events = (raw.events ?? []).slice(0, limit).map(summarizeEvent);

  return {
    summary: `Retrieved ${events.length} open NASA EONET natural disaster events${args.days ? ` from the last ${args.days} days` : ''}.`,
    count: events.length,
    events,
    source: url,
  };
}

export async function searchEventsByCategory(
  fetchText: FetchText,
  args: { category: string; status?: 'open' | 'closed' | 'all'; days?: number; limit?: number }
): Promise<Record<string, unknown> & { summary: string }> {
  const category = args.category.trim();
  if (!/^[a-zA-Z0-9_-]{2,40}$/.test(category)) {
    throw new InputError('category must be a valid EONET category ID (e.g. "wildfires", "severeStorms", "volcanoes").');
  }
  const status = args.status ?? 'open';
  const limit = Math.min(Math.max(args.limit ?? 15, 1), 50);
  const params = new URLSearchParams({ category, status, limit: String(limit) });
  if (args.days !== undefined) {
    if (!Number.isInteger(args.days) || args.days < 1 || args.days > 365) {
      throw new InputError('days must be an integer between 1 and 365.');
    }
    params.set('days', String(args.days));
  }
  const url = `${BASE_URL}/events?${params.toString()}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 600 })) as { events?: EonetEvent[] };
  const events = (raw.events ?? []).slice(0, limit).map(summarizeEvent);

  return {
    summary: `Found ${events.length} ${status} NASA EONET events in category "${category}".`,
    category,
    status,
    count: events.length,
    events,
    source: url,
  };
}

export async function getEventDetails(
  fetchText: FetchText,
  args: { event_id: string }
): Promise<Record<string, unknown> & { summary: string }> {
  const eventId = args.event_id.trim();
  if (!/^[A-Za-z0-9_-]{4,40}$/.test(eventId)) {
    throw new InputError('event_id must be a valid EONET event ID (e.g. "EONET_26791").');
  }
  const url = `${BASE_URL}/events/${encodeURIComponent(eventId)}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 600 })) as EonetEvent;
  const base = summarizeEvent(raw);
  const timeline = (raw.geometry ?? []).slice(-25).map((g) => ({
    date: g.date ?? null,
    type: g.type ?? null,
    coordinates: g.coordinates ?? null,
    magnitude_value: g.magnitudeValue ?? null,
    magnitude_unit: g.magnitudeUnit ?? null,
  }));

  return {
    summary: `${base.id}: "${base.title}" (${base.status}, ${base.observation_count} geometry observations).`,
    ...base,
    timeline,
    source: url,
  };
}

export async function listEventCategories(
  fetchText: FetchText,
  args: { query?: string }
): Promise<Record<string, unknown> & { summary: string }> {
  const url = `${BASE_URL}/categories`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 86400 })) as { categories?: EonetCategory[] };
  const q = args.query?.trim().toLowerCase();
  let cats = raw.categories ?? [];
  if (q) {
    cats = cats.filter(
      (c) =>
        (c.id ?? '').toLowerCase().includes(q) ||
        (c.title ?? '').toLowerCase().includes(q) ||
        (c.description ?? '').toLowerCase().includes(q)
    );
  }
  const categories = cats.map((c) => ({
    id: c.id,
    title: c.title ?? '',
    description: c.description ?? '',
    link: c.link ?? null,
  }));

  return {
    summary: `Listed ${categories.length} NASA EONET natural event categories.`,
    count: categories.length,
    categories,
    source: url,
  };
}

export async function searchEventsByBbox(
  fetchText: FetchText,
  args: {
    min_lon: number;
    min_lat: number;
    max_lon: number;
    max_lat: number;
    status?: 'open' | 'closed' | 'all';
    days?: number;
    limit?: number;
  }
): Promise<Record<string, unknown> & { summary: string }> {
  if (
    !Number.isFinite(args.min_lon) ||
    !Number.isFinite(args.max_lon) ||
    args.min_lon < -180 ||
    args.max_lon > 180 ||
    args.min_lon >= args.max_lon
  ) {
    throw new InputError('Longitude bounds must satisfy -180 <= min_lon < max_lon <= 180.');
  }
  if (
    !Number.isFinite(args.min_lat) ||
    !Number.isFinite(args.max_lat) ||
    args.min_lat < -90 ||
    args.max_lat > 90 ||
    args.min_lat >= args.max_lat
  ) {
    throw new InputError('Latitude bounds must satisfy -90 <= min_lat < max_lat <= 90.');
  }
  const status = args.status ?? 'open';
  const limit = Math.min(Math.max(args.limit ?? 15, 1), 50);
  // EONET v3 expects bbox as minLon,maxLat,maxLon,minLat
  const bboxParam = `${args.min_lon},${args.max_lat},${args.max_lon},${args.min_lat}`;
  const params = new URLSearchParams({ bbox: bboxParam, status, limit: String(limit) });
  if (args.days !== undefined) {
    if (!Number.isInteger(args.days) || args.days < 1 || args.days > 365) {
      throw new InputError('days must be an integer between 1 and 365.');
    }
    params.set('days', String(args.days));
  }
  const url = `${BASE_URL}/events?${params.toString()}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 600 })) as { events?: EonetEvent[] };
  const events = (raw.events ?? []).slice(0, limit).map(summarizeEvent);

  return {
    summary: `Found ${events.length} ${status} NASA EONET events inside bounding box [${args.min_lon}, ${args.min_lat}, ${args.max_lon}, ${args.max_lat}].`,
    bbox: { min_lon: args.min_lon, min_lat: args.min_lat, max_lon: args.max_lon, max_lat: args.max_lat },
    status,
    count: events.length,
    events,
    source: url,
  };
}
