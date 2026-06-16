import { Router } from 'express';
import { z } from 'zod';
import { eq, desc } from 'drizzle-orm';
import { db } from '../db/index.js';
import { interessados, veiculos } from '../db/schema.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

const leadSchema = z.object({
  nome: z.string().min(1),
  telefone: z.string().min(1),
  email: z.string().email().optional().nullable().or(z.literal('')),
  veiculoId: z.coerce.number().int().optional().nullable(),
  mensagem: z.string().optional().nullable(),
  origem: z.string().default('site'),
});

router.post('/public', async (req, res) => {
  const parsed = leadSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [novo] = await db.insert(interessados).values(parsed.data).returning();
  res.status(201).json({ ok: true, id: novo.id });
});

router.get('/', requireAuth, async (_req, res) => {
  const lista = await db
    .select({
      lead: interessados,
      veiculo: { id: veiculos.id, marca: veiculos.marca, modelo: veiculos.modelo, placa: veiculos.placa },
    })
    .from(interessados)
    .leftJoin(veiculos, eq(interessados.veiculoId, veiculos.id))
    .orderBy(desc(interessados.createdAt));
  res.json(lista.map((r) => ({ ...r.lead, veiculo: r.veiculo })));
});

router.put('/:id', requireAuth, async (req, res) => {
  const parsed = z.object({
    status: z.enum(['novo', 'contato', 'negociacao', 'perdido', 'ganho']).optional(),
    origem: z.string().optional(),
    mensagem: z.string().optional().nullable(),
    ultimaInteracao: z.coerce.date().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [atualizado] = await db.update(interessados).set(parsed.data).where(eq(interessados.id, Number(req.params.id))).returning();
  if (!atualizado) return res.status(404).json({ error: 'Lead não encontrado' });
  res.json(atualizado);
});

router.delete('/:id', requireAuth, async (req, res) => {
  await db.delete(interessados).where(eq(interessados.id, Number(req.params.id)));
  res.json({ ok: true });
});

export default router;
