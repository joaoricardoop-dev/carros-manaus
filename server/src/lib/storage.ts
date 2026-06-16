import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { Client } from '@replit/object-storage';

const DRIVER = process.env.STORAGE_DRIVER ?? (process.env.REPL_ID ? 'replit' : 'disk');
const BUCKET_PREFIX = 'uploads';

const DISK_DIR = path.resolve(process.cwd(), 'uploads');
if (DRIVER === 'disk' && !fs.existsSync(DISK_DIR)) {
  fs.mkdirSync(DISK_DIR, { recursive: true });
}

let replitClient: Client | null = null;
function getReplitClient(): Client {
  if (!replitClient) replitClient = new Client();
  return replitClient;
}

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
};

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = /^image\/(jpeg|jpg|png|webp|gif)$/.test(file.mimetype);
    cb(ok ? null : new Error('Apenas imagens JPG, PNG, WEBP ou GIF'), ok);
  },
});

export interface SavedFile {
  key: string;
  url: string;
}

export async function saveFile(buffer: Buffer, originalName: string): Promise<SavedFile> {
  const ext = path.extname(originalName).toLowerCase() || '.jpg';
  const filename = `${randomUUID()}${ext}`;
  const key = `${BUCKET_PREFIX}/${filename}`;

  if (DRIVER === 'replit') {
    const result = await getReplitClient().uploadFromBytes(key, buffer);
    if (!result.ok) throw new Error(`Object Storage falhou: ${result.error?.message ?? 'erro desconhecido'}`);
  } else {
    fs.writeFileSync(path.join(DISK_DIR, filename), buffer);
  }

  return { key, url: `/uploads/${filename}` };
}

export async function readFile(filename: string): Promise<{ buffer: Buffer; mime: string } | null> {
  const ext = path.extname(filename).toLowerCase();
  const mime = MIME_BY_EXT[ext] ?? 'application/octet-stream';

  if (DRIVER === 'replit') {
    const key = `${BUCKET_PREFIX}/${filename}`;
    const result = await getReplitClient().downloadAsBytes(key);
    if (!result.ok || !result.value) return null;
    const value = result.value;
    const buffer = Array.isArray(value) ? Buffer.concat(value as Buffer[]) : Buffer.from(value as Uint8Array);
    return { buffer, mime };
  } else {
    const fp = path.join(DISK_DIR, filename);
    if (!fs.existsSync(fp)) return null;
    return { buffer: fs.readFileSync(fp), mime };
  }
}

export async function deleteFile(urlOrFilename: string): Promise<void> {
  const filename = urlOrFilename.split('/').pop();
  if (!filename) return;

  if (DRIVER === 'replit') {
    const key = `${BUCKET_PREFIX}/${filename}`;
    try {
      await getReplitClient().delete(key);
    } catch {
      // ignora se o arquivo já não existir
    }
  } else {
    const fp = path.join(DISK_DIR, filename);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  }
}

export const STORAGE_INFO = { driver: DRIVER };
