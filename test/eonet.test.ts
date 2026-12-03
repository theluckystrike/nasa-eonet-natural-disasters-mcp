import { describe, expect, it } from 'vitest';
import {
  getEventDetails,
  InputError,
  listEventCategories,
  listOpenEvents,
  searchEventsByBbox,
  searchEventsByCategory,
} from '../src/core.js';
import { normalizeProtocolVersion } from '../src/worker.js';
import { TOOL_INFO } from '../src/tools.js';
import type { FetchText } from '../src/types.js';

const SAMPLE_EVENT = {
  id: 'EONET_26791',
  title: 'Wildfire Dugger, Cleburne, Alabama',
  description: '5 Miles SE from Piedmont, AL',
  link: 'https://eonet.gsfc.nasa.gov/api/v3/events/EONET_26791',
  closed: null,
  categories: [{ id: 'wildfires', title: 'Wildfires' }],
  sources: [{ id: 'IRWIN', url: 'https://irwin.doi.gov/' }],
  geometry: [
    {
      magnitudeValue: 350,
      magnitudeUnit: 'acres',
      date: '2026-12-02T14:00:00Z',
      type: 'Point',
      coordinates: [-85.55, 33.88],
    },
  ],
};

const mockFetch: FetchText = async (url) => {
  if (url.includes('/events/EONET_26791')) {
    return JSON.stringify(SAMPLE_EVENT);
  }
  if (url.includes('/events?')) {
    return JSON.stringify({ events: [SAMPLE_EVENT] });
  }
  if (url.includes('/categories')) {
    return JSON.stringify({
      categories: [
        { id: 'wildfires', title: 'Wildfires', description: 'Wildfires include all nature of fire.' },
        { id: 'volcanoes', title: 'Volcanoes', description: 'Volcanic eruptions and ash plumes.' },
      ],
    });
  }
  throw new Error('HTTP 404');
};

describe('nasa-eonet-natural-disasters-mcp', () => {
  it('registers all 5 tools', () => {
    expect(TOOL_INFO).toHaveLength(5);
  });

  it('lists open events with days filter', async () => {
    const res = await listOpenEvents(mockFetch, { days: 14, limit: 5 });
    expect(res.count).toBe(1);
    expect((res.events as Array<{ id: string }>)[0].id).toBe('EONET_26791');
    expect(res.source).toContain('days=14');
  });

  it('rejects out-of-range days parameter', async () => {
    await expect(listOpenEvents(mockFetch, { days: 500 })).rejects.toThrow(InputError);
  });

  it('searches events by category', async () => {
    const res = await searchEventsByCategory(mockFetch, { category: 'wildfires', status: 'open' });
    expect(res.category).toBe('wildfires');
    expect(res.count).toBe(1);
    expect(res.source).toContain('category=wildfires');
  });

  it('rejects malformed category ID', async () => {
    await expect(searchEventsByCategory(mockFetch, { category: 'bad category!' })).rejects.toThrow(InputError);
  });

  it('retrieves single event details and timeline', async () => {
    const res = await getEventDetails(mockFetch, { event_id: 'EONET_26791' });
    expect(res.id).toBe('EONET_26791');
    expect(res.status).toBe('open');
    expect((res.timeline as unknown[]).length).toBe(1);
  });

  it('rejects malformed event_id', async () => {
    await expect(getEventDetails(mockFetch, { event_id: 'bad id!' })).rejects.toThrow(InputError);
  });

  it('lists and filters event categories', async () => {
    const res = await listEventCategories(mockFetch, { query: 'volcano' });
    expect(res.count).toBe(1);
    expect((res.categories as Array<{ id: string }>)[0].id).toBe('volcanoes');
  });

  it('searches events by bounding box with EONET minLon,maxLat,maxLon,minLat order', async () => {
    const res = await searchEventsByBbox(mockFetch, {
      min_lon: -125,
      min_lat: 24,
      max_lon: -65,
      max_lat: 50,
    });
    expect(res.count).toBe(1);
    expect(res.source).toContain('bbox=-125%2C50%2C-65%2C24');
  });

  it('rejects inverted bounding box coordinates', async () => {
    await expect(
      searchEventsByBbox(mockFetch, { min_lon: -65, min_lat: 24, max_lon: -125, max_lat: 50 })
    ).rejects.toThrow(InputError);
  });

  it('normalizes future MCP protocol version headers cleanly', () => {
    const req = new Request('https://example.com/mcp', {
      method: 'POST',
      headers: { 'mcp-protocol-version': '2026-07-28' },
    });
    expect(normalizeProtocolVersion(req).headers.get('mcp-protocol-version')).not.toBe('2026-07-28');
  });
});
