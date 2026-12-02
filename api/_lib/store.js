// Storage layer. On Vercel (BLOB_READ_WRITE_TOKEN set) everything lives in Vercel Blob as PRIVATE blobs.
// Without a token (local development) it falls back to a plain ./.data folder so the app runs offline.
import { put, get } from '@vercel/blob';
import fs from 'node:fs/promises';
import path from 'node:path';

const TOKEN = process.env.BLOB_READ_WRITE_TOKEN;
const ACCESS = process.env.BLOB_ACCESS || 'private';
const ROOT = process.cwd();
const LOCAL = path.join(ROOT, '.data');
export const usingBlob = !!(TOKEN || process.env.BLOB_STORE_ID); // BLOB_STORE_ID = Vercel's token-less (OIDC) connection

export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }

// only simple relative paths such as content/data/snap/exam.json or users/abc.json
export function safePath(p) {
  if (typeof p !== 'string' || !/^[a-zA-Z0-9._\-/]+$/.test(p) || p.includes('..') || p.startsWith('/') || p.length > 200) throw new HttpError(400, 'Bad path');
  return p;
}

export async function readBuf(p) {
  safePath(p);
  if (usingBlob) {
    try {
      const r = await get(p, { access: ACCESS, useCache: false });
      if (!r || r.statusCode !== 200) return null;
      return { buf: Buffer.from(await new Response(r.stream).arrayBuffer()), type: r.blob.contentType };
    } catch (e) {
      if (e && (e.name === 'BlobNotFoundError' || /not.?found/i.test(e.message || ''))) return null;
      throw e;
    }
  }
  try { return { buf: await fs.readFile(path.join(LOCAL, p)) }; } catch { return null; }
}

export async function writeBuf(p, body, contentType) {
  safePath(p);
  if (usingBlob) {
    await put(p, body, { access: ACCESS, allowOverwrite: true, addRandomSuffix: false, contentType, cacheControlMaxAge: 60 });
  } else {
    const f = path.join(LOCAL, p);
    await fs.mkdir(path.dirname(f), { recursive: true });
    await fs.writeFile(f, body);
  }
}

export async function readJSON(p) {
  const r = await readBuf(p);
  if (!r) return null;
  try { return JSON.parse(r.buf.toString('utf8')); } catch { return null; }
}
export const writeJSON = (p, obj) => writeBuf(p, JSON.stringify(obj), 'application/json');

// Content (papers, exam configs, figures): the Blob copy wins, the bundled ./seed folder is the fallback
export async function readContent(rel) {
  safePath(rel);
  const fromStore = await readBuf('content/' + rel);
  if (fromStore) return fromStore;
  try { return { buf: await fs.readFile(path.join(ROOT, 'seed', rel)) }; } catch { return null; }
}
