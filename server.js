'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const { PRODUCT_CATEGORIES, calculateAQL } = require('./lib/aql');
const { calculateEconomics, REGIONAL_AGENCY_BENCHMARKS, PRICING_TIERS } = require('./lib/economics');
const { verifyHashChain } = require('./lib/integrity');
const { MULTILINGUAL_SCRIPTS, getProviderStatus, analyzeInspectionObservation } = require('./lib/aiAdapter');
const store = require('./lib/store');

const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > 10 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(res, pathname) {
  const safeRel = pathname === '/' ? '/index.html' : pathname;
  const resolved = path.normalize(path.join(PUBLIC_DIR, safeRel));
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  fs.readFile(resolved, (err, data) => {
    if (err) {
      // SPA fallback for clean paths
      if (!path.extname(safeRel)) {
        const indexPath = path.join(PUBLIC_DIR, 'index.html');
        fs.readFile(indexPath, (err2, indexData) => {
          if (err2) {
            res.writeHead(404);
            res.end('Not found');
            return;
          }
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(indexData);
        });
        return;
      }
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  const method = req.method || 'GET';

  try {
    if (pathname === '/favicon.ico') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': req.headers.origin || '*',
        'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      });
      res.end();
      return;
    }

    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(res, 200, { ok: true, service: 'verisight-ai', ai: getProviderStatus(), timestamp: new Date().toISOString() });
    }

    if (pathname === '/api/config' && method === 'GET') {
      return sendJson(res, 200, {
        ai: getProviderStatus(),
        categories: PRODUCT_CATEGORIES,
        languages: MULTILINGUAL_SCRIPTS,
        regions: REGIONAL_AGENCY_BENCHMARKS,
        tiers: PRICING_TIERS
      });
    }

    if (pathname === '/api/aql/calculate' && method === 'POST') {
      const body = await readJsonBody(req);
      return sendJson(res, 200, calculateAQL(body));
    }

    if (pathname === '/api/economics/calculate' && method === 'POST') {
      const body = await readJsonBody(req);
      return sendJson(res, 200, calculateEconomics(body));
    }

    if (pathname === '/api/inspections' && method === 'GET') {
      return sendJson(res, 200, { inspections: store.listInspections() });
    }

    if (pathname === '/api/inspections' && method === 'POST') {
      const body = await readJsonBody(req);
      const created = store.createInspection(body);
      return sendJson(res, 201, { inspection: created });
    }

    const inspMatch = pathname.match(/^\/api\/inspections\/([A-Za-z0-9-]+)(?:\/([a-z-]+))?$/);
    if (inspMatch) {
      const id = inspMatch[1];
      const action = inspMatch[2];

      if (!action && method === 'GET') {
        const insp = store.getInspection(id);
        if (!insp) return sendJson(res, 404, { error: 'Inspection not found' });
        return sendJson(res, 200, { inspection: insp });
      }

      if (!action && method === 'DELETE') {
        const ok = store.deleteInspection(id);
        return ok ? sendJson(res, 200, { deleted: true, id }) : sendJson(res, 404, { error: 'Inspection not found' });
      }

      if (action === 'evidence' && method === 'POST') {
        const body = await readJsonBody(req);
        const result = store.appendEvidence(id, body);
        if (!result) return sendJson(res, 404, { error: 'Inspection not found' });
        return sendJson(res, 201, result);
      }

      if (action === 'integrity' && method === 'POST') {
        const body = await readJsonBody(req);
        const updated = store.updateIntegrity(id, body);
        if (!updated) return sendJson(res, 404, { error: 'Inspection not found' });
        return sendJson(res, 200, { inspection: updated });
      }

      if (action === 'finalize' && method === 'POST') {
        const updated = store.finalizeInspection(id);
        if (!updated) return sendJson(res, 404, { error: 'Inspection not found' });
        return sendJson(res, 200, { inspection: updated });
      }

      if (action === 'review' && method === 'POST') {
        const body = await readJsonBody(req);
        const updated = store.submitHumanReview(id, body);
        if (!updated) return sendJson(res, 404, { error: 'Inspection not found' });
        return sendJson(res, 200, { inspection: updated });
      }

      if (action === 'verify-chain' && method === 'POST') {
        const insp = store.getInspection(id);
        if (!insp) return sendJson(res, 404, { error: 'Inspection not found' });
        return sendJson(res, 200, verifyHashChain(insp));
      }

      if (action === 'ai-analyze' && method === 'POST') {
        const insp = store.getInspection(id);
        if (!insp) return sendJson(res, 404, { error: 'Inspection not found' });
        const body = await readJsonBody(req);
        const analysis = await analyzeInspectionObservation({
          category: insp.category,
          stepName: body.stepName || 'Live Visual Inspection',
          note: body.note || '',
          lighting: body.lighting || insp.integrity.lighting,
          noiseLevel: body.noiseLevel || insp.integrity.noiseLevel,
          imageBase64: body.imageBase64 || null
        });
        return sendJson(res, 200, { analysis });
      }
    }

    if (pathname.startsWith('/api/')) {
      return sendJson(res, 404, { error: 'API route not found' });
    }

    serveStatic(res, pathname);
  } catch (err) {
    console.error('[VeriSight Server Error]', err);
    sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`VeriSight AI running at http://localhost:${PORT}`);
});
