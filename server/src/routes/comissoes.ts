import { Router } from 'express';
import { z } from 'zod';
import { eq, desc, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { comissoes, vendas, users, veiculos } from '../db/schema.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const comissaoSchema = z.object({
  vendaId: z.coerce.number().int(),
  vendedorId: z.coerce.number().int().optional().nullable(),
  percentual: z.coerce.string().default('0.02'),
  valorBase: z.coerce.string(),
  valor: z.coerce.string(),
  status: z.enum(['pendente', 'aprovada', 'paga', 'cancelada']).default('pendente'),
  dataPagamento: z.coerce.date().optional().nullable(),
  observacoes: z.string().optional().nullable(),
});

router.get('/', async (_req, res) => {
  const lista = await db
    .select({
      comissao: comissoes,
      venda: {
        id: vendas.id,
        valorVenda: vendas.valorVenda,
        dataVenda: vendas.dataVenda,
        veiculoId: vendas.veiculoId,
      },
      vendedor: { id: users.id, name: users.name },
      veiculo: { id: veiculos.id, marca: veiculos.marca, modelo: veiculos.modelo, placa: veiculos.placa },
    })
    .from(comissoes)
    .leftJoin(vendas, eq(comissoes.vendaId, vendas.id))
    .leftJoin(users, eq(comissoes.vendedorId, users.id))
    .leftJoin(veiculos, eq(vendas.veiculoId, veiculos.id))
    .orderBy(desc(comissoes.createdAt));
  res.json(lista.map((r) => ({ ...r.comissao, venda: r.venda, vendedor: r.vendedor, veiculo: r.veiculo })));
});

router.post('/', async (req, res) => {
  const parsed = comissaoSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [nova] = await db.insert(comissoes).values(parsed.data).returning();
  res.status(201).json(nova);
});

router.put('/:id', requireRole('admin'), async (req, res) => {
  const parsed = comissaoSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [atualizada] = await db.update(comissoes).set(parsed.data).where(eq(comissoes.id, Number(req.params.id))).returning();
  if (!atualizada) return res.status(404).json({ error: 'Comissão não encontrada' });
  res.json(atualizada);
});

router.delete('/:id', requireRole('admin'), async (req, res) => {
  await db.delete(comissoes).where(eq(comissoes.id, Number(req.params.id)));
  res.json({ ok: true });
});

// Resumo por vendedor
router.get('/resumo-vendedor', async (_req, res) => {
  const rows = await db
    .select({
      vendedorId: comissoes.vendedorId,
      vendedor: users.name,
      total: sql<string>`COALESCE(SUM(${comissoes.valor}), 0)`,
      pagas: sql<string>`COALESCE(SUM(CASE WHEN ${comissoes.status} = 'paga' THEN ${comissoes.valor} ELSE 0 END), 0)`,
      pendentes: sql<string>`COALESCE(SUM(CASE WHEN ${comissoes.status} = 'pendente' THEN ${comissoes.valor} ELSE 0 END), 0)`,
      qtd: sql<number>`COUNT(*)`,
    })
    .from(comissoes)
    .leftJoin(users, eq(comissoes.vendedorId, users.id))
    .groupBy(comissoes.vendedorId, users.name);
  res.json(rows);
});

export default router;
