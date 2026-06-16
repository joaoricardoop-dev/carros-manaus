import { Router } from 'express';
import { z } from 'zod';
import { eq, and, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { metas, vendas, users } from '../db/schema.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const metaSchema = z.object({
  vendedorId: z.coerce.number().int().optional().nullable(),
  ano: z.coerce.number().int(),
  mes: z.coerce.number().int().min(1).max(12),
  metaQuantidade: z.coerce.number().int().default(0),
  metaFaturamento: z.coerce.string().default('0'),
  observacoes: z.string().optional().nullable(),
});

router.get('/', async (req, res) => {
  const ano = Number(req.query.ano ?? new Date().getFullYear());
  const lista = await db
    .select({
      meta: metas,
      vendedor: { id: users.id, name: users.name },
    })
    .from(metas)
    .leftJoin(users, eq(metas.vendedorId, users.id))
    .where(eq(metas.ano, ano))
    .orderBy(metas.mes);
  res.json(lista.map((r) => ({ ...r.meta, vendedor: r.vendedor })));
});

router.post('/', requireRole('admin'), async (req, res) => {
  const parsed = metaSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [nova] = await db.insert(metas).values(parsed.data).returning();
  res.status(201).json(nova);
});

router.put('/:id', requireRole('admin'), async (req, res) => {
  const parsed = metaSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [atualizada] = await db.update(metas).set({ ...parsed.data, updatedAt: new Date() }).where(eq(metas.id, Number(req.params.id))).returning();
  if (!atualizada) return res.status(404).json({ error: 'Meta não encontrada' });
  res.json(atualizada);
});

router.delete('/:id', requireRole('admin'), async (req, res) => {
  await db.delete(metas).where(eq(metas.id, Number(req.params.id)));
  res.json({ ok: true });
});

// Realizado vs meta — agrupa vendas por mês/vendedor no ano
router.get('/acompanhamento', async (req, res) => {
  const ano = Number(req.query.ano ?? new Date().getFullYear());
  const inicio = new Date(ano, 0, 1);
  const fim = new Date(ano + 1, 0, 1);

  const realizado = await db
    .select({
      vendedorId: vendas.vendedorId,
      mes: sql<number>`EXTRACT(MONTH FROM ${vendas.dataVenda})::int`,
      qtd: sql<number>`COUNT(*)`,
      total: sql<string>`COALESCE(SUM(${vendas.valorVenda}), 0)`,
    })
    .from(vendas)
    .where(and(eq(vendas.status, 'concluida'), sql`${vendas.dataVenda} >= ${inicio}`, sql`${vendas.dataVenda} < ${fim}`))
    .groupBy(vendas.vendedorId, sql`EXTRACT(MONTH FROM ${vendas.dataVenda})`);

  const metasAno = await db.select().from(metas).where(eq(metas.ano, ano));

  res.json({ ano, realizado, metas: metasAno });
});

export default router;
