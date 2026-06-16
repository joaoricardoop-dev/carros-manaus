import { Router } from 'express';
import { z } from 'zod';
import { eq, desc, and, lt, gte, lte, ne } from 'drizzle-orm';
import { db } from '../db/index.js';
import { contasPagar, contasReceber, clientes, veiculos } from '../db/schema.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

const contaPagarSchema = z.object({
  fornecedorId: z.coerce.number().int().optional().nullable(),
  veiculoId: z.coerce.number().int().optional().nullable(),
  despesaId: z.coerce.number().int().optional().nullable(),
  descricao: z.string().min(1),
  categoria: z.string().default('outros'),
  valor: z.coerce.string(),
  parcela: z.coerce.number().int().default(1),
  totalParcelas: z.coerce.number().int().default(1),
  vencimento: z.coerce.date(),
  dataPagamento: z.coerce.date().optional().nullable(),
  status: z.enum(['em_aberto', 'pago', 'atrasado', 'cancelado']).default('em_aberto'),
  banco: z.string().optional().nullable(),
  observacoes: z.string().optional().nullable(),
});

const contaReceberSchema = z.object({
  clienteId: z.coerce.number().int().optional().nullable(),
  veiculoId: z.coerce.number().int().optional().nullable(),
  vendaId: z.coerce.number().int().optional().nullable(),
  descricao: z.string().min(1),
  valor: z.coerce.string(),
  parcela: z.coerce.number().int().default(1),
  totalParcelas: z.coerce.number().int().default(1),
  vencimento: z.coerce.date(),
  dataRecebimento: z.coerce.date().optional().nullable(),
  status: z.enum(['em_aberto', 'pago', 'atrasado', 'cancelado']).default('em_aberto'),
  banco: z.string().optional().nullable(),
  observacoes: z.string().optional().nullable(),
});

/* ─── Pagar ─── */
router.get('/pagar', async (_req, res) => {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  // Atualiza status para "atrasado" no select
  const lista = await db
    .select({
      conta: contasPagar,
      fornecedor: { id: clientes.id, nome: clientes.nome },
      veiculo: { id: veiculos.id, marca: veiculos.marca, modelo: veiculos.modelo, placa: veiculos.placa },
    })
    .from(contasPagar)
    .leftJoin(clientes, eq(contasPagar.fornecedorId, clientes.id))
    .leftJoin(veiculos, eq(contasPagar.veiculoId, veiculos.id))
    .orderBy(desc(contasPagar.vencimento));
  const mapped = lista.map((r) => {
    const c = r.conta;
    let status = c.status;
    if (status === 'em_aberto' && new Date(c.vencimento) < hoje) status = 'atrasado';
    return { ...c, status, fornecedor: r.fornecedor, veiculo: r.veiculo };
  });
  res.json(mapped);
});

router.post('/pagar', async (req, res) => {
  const parsed = contaPagarSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [nova] = await db.insert(contasPagar).values(parsed.data).returning();
  res.status(201).json(nova);
});

router.put('/pagar/:id', async (req, res) => {
  const parsed = contaPagarSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [atualizada] = await db.update(contasPagar).set(parsed.data).where(eq(contasPagar.id, Number(req.params.id))).returning();
  if (!atualizada) return res.status(404).json({ error: 'Conta não encontrada' });
  res.json(atualizada);
});

router.delete('/pagar/:id', async (req, res) => {
  await db.delete(contasPagar).where(eq(contasPagar.id, Number(req.params.id)));
  res.json({ ok: true });
});

router.post('/pagar/:id/pagar', async (req, res) => {
  const [atualizada] = await db
    .update(contasPagar)
    .set({ status: 'pago', dataPagamento: new Date() })
    .where(eq(contasPagar.id, Number(req.params.id)))
    .returning();
  if (!atualizada) return res.status(404).json({ error: 'Conta não encontrada' });
  res.json(atualizada);
});

/* ─── Receber ─── */
router.get('/receber', async (_req, res) => {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const lista = await db
    .select({
      conta: contasReceber,
      cliente: { id: clientes.id, nome: clientes.nome },
      veiculo: { id: veiculos.id, marca: veiculos.marca, modelo: veiculos.modelo, placa: veiculos.placa },
    })
    .from(contasReceber)
    .leftJoin(clientes, eq(contasReceber.clienteId, clientes.id))
    .leftJoin(veiculos, eq(contasReceber.veiculoId, veiculos.id))
    .orderBy(desc(contasReceber.vencimento));
  const mapped = lista.map((r) => {
    const c = r.conta;
    let status = c.status;
    if (status === 'em_aberto' && new Date(c.vencimento) < hoje) status = 'atrasado';
    return { ...c, status, cliente: r.cliente, veiculo: r.veiculo };
  });
  res.json(mapped);
});

router.post('/receber', async (req, res) => {
  const parsed = contaReceberSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [nova] = await db.insert(contasReceber).values(parsed.data).returning();
  res.status(201).json(nova);
});

router.put('/receber/:id', async (req, res) => {
  const parsed = contaReceberSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [atualizada] = await db.update(contasReceber).set(parsed.data).where(eq(contasReceber.id, Number(req.params.id))).returning();
  if (!atualizada) return res.status(404).json({ error: 'Conta não encontrada' });
  res.json(atualizada);
});

router.delete('/receber/:id', async (req, res) => {
  await db.delete(contasReceber).where(eq(contasReceber.id, Number(req.params.id)));
  res.json({ ok: true });
});

router.post('/receber/:id/receber', async (req, res) => {
  const [atualizada] = await db
    .update(contasReceber)
    .set({ status: 'pago', dataRecebimento: new Date() })
    .where(eq(contasReceber.id, Number(req.params.id)))
    .returning();
  if (!atualizada) return res.status(404).json({ error: 'Conta não encontrada' });
  res.json(atualizada);
});

export default router;
