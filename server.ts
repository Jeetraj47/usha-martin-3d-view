import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  BUILDINGS,
  CAMPUS_EVENTS,
  CLASSROOMS_AND_FACILITIES,
  CustomMarker,
  DEFAULT_CUSTOM_MARKERS,
} from './src/data/campusData.ts';
import { validateMarkerInput } from './src/utils/search.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Confined server-side storage directory for custom campus markers
const DATA_DIR = path.resolve(process.cwd(), 'data');
const MARKERS_FILE = path.resolve(DATA_DIR, 'markers.json');
if (!MARKERS_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid storage path configuration');
}

function loadMarkersFromDisk(): CustomMarker[] {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(MARKERS_FILE)) {
      fs.writeFileSync(MARKERS_FILE, JSON.stringify(DEFAULT_CUSTOM_MARKERS, null, 2), 'utf8');
      return [...DEFAULT_CUSTOM_MARKERS];
    }
    const raw = fs.readFileSync(MARKERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_CUSTOM_MARKERS];
    return parsed;
  } catch {
    return [...DEFAULT_CUSTOM_MARKERS];
  }
}

function saveMarkersToDisk(markers: CustomMarker[]) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(MARKERS_FILE, JSON.stringify(markers, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist campus markers:', err);
  }
}

function computeETag(payload: string): string {
  return `"${crypto.createHash('sha1').update(payload).digest('hex')}"`;
}

async function startServer() {
  const app = express();
  let markersStore: CustomMarker[] = loadMarkersFromDisk();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Campus directory & architecture dataset (cacheable with ETag + stale-while-revalidate)
  app.get('/api/campus', (req, res) => {
    const body = JSON.stringify({
      university: 'Usha Martin University',
      location: 'Angara, Ranchi 835103, Jharkhand',
      version: '2026.1',
      buildings: BUILDINGS,
      facilities: CLASSROOMS_AND_FACILITIES,
      events: CAMPUS_EVENTS,
    });
    const etag = computeETag(body);
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=86400');
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }
    res.type('application/json').send(body);
  });

  // Custom meeting spot markers
  app.get('/api/markers', (req, res) => {
    const body = JSON.stringify({ markers: markersStore });
    const etag = computeETag(body);
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'private, max-age=30, stale-while-revalidate=3600');
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }
    res.type('application/json').send(body);
  });

  app.post('/api/markers', (req, res) => {
    const validation = validateMarkerInput(req.body ?? {});
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }
    if (markersStore.length >= 100) {
      res.status(429).json({ error: 'Maximum of 100 saved campus markers reached.' });
      return;
    }

    const marker: CustomMarker = {
      id: `mk-${crypto.randomUUID().slice(0, 12)}`,
      title: validation.data.title,
      category: validation.data.category,
      description: validation.data.description,
      worldX: Math.round(validation.data.worldX * 10) / 10,
      worldZ: Math.round(validation.data.worldZ * 10) / 10,
      createdAt: new Date().toISOString(),
    };
    markersStore = [marker, ...markersStore];
    saveMarkersToDisk(markersStore);
    res.status(201).json({ marker });
  });

  app.delete('/api/markers/:id', (req, res) => {
    const id = String(req.params.id || '');
    if (!/^[a-zA-Z0-9_-]{3,64}$/.test(id)) {
      res.status(400).json({ error: 'Invalid marker identifier.' });
      return;
    }
    const before = markersStore.length;
    markersStore = markersStore.filter((m) => m.id !== id);
    if (markersStore.length === before) {
      res.status(404).json({ error: 'Marker not found.' });
      return;
    }
    saveMarkersToDisk(markersStore);
    res.status(200).json({ deleted: id });
  });

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ status: 'ok', cachedSupport: true, timestamp: new Date().toISOString() });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '7d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Usha Martin Campus 3D server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
