import { Router } from 'express';
import { readFile } from '../lib/storage.js';

const router = Router();

router.get('/:filename', async (req, res) => {
  const file = await readFile(req.params.filename);
  if (!file) return res.status(404).send('Arquivo não encontrado');
  res.setHeader('Content-Type', file.mime);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(file.buffer);
});

export default router;
