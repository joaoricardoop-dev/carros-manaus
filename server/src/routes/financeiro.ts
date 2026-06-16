import { Router } from 'express';
import { z } from 'zod';
import { eq, desc, sql, and, gte, lte } from 'drizzle-orm';
import { db } from '../db/index.js';
import { despesas, receitas, vendas, veiculos } from '../db/schema.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

const despesaSchema = z.object({
  descricao: z.string().min(1),
  categoria: z.enum(['veiculo', 'operacional', 'salario', 'aluguel', 'marketing', 'imposto', 'outros']),
  veiculoId: z.coerce.number().int().optional().nullable(),
  valor: z.coerce.string(),
  dataDespesa: z.coerce.date(),
  dataPagamento: z.coerce.date().optional().nullable(),
  formaPagamento: z.string().optional().nullable(),
  pago: z.coerce.boolean().default(false),
  observacoes: z.string().optional().nullable(),
});

const receitaSchema = z.object({
  descricao: z.string().min(1),
  categoria: z.string().min(1),
  valor: z.coerce.string(),
  dataReceita: z.coerce.date(),
  dataRecebimento: z.coerce.date().optional().nullable(),
  recebido: z.coerce.boolean().default(false),
  observacoes: z.string().optional().nullable(),
});

router.get('/despesas', async (req, res) => {
  const { veiculoId, pago } = req.query;
  const where = [];
  if (veiculoId) where.push(eq(despesas.veiculoId, Number(veiculoId)));
  if (pago !== undefined) where.push(eq(despesas.pago, pago === 'true'));
  const lista = where.length
    ? await db.select().from(despesas).where(and(...where)).orderBy(desc(despesas.dataDespesa))
    : await db.select().from(despesas).orderBy(desc(despesas.dataDespesa));
  res.json(lista);
});

router.post('/despesas', async (req, res) => {
  const parsed = despesaSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [nova] = await db.insert(despesas).values(parsed.data).returning();
  res.status(201).json(nova);
});

router.put('/despesas/:id', async (req, res) => {
  const parsed = despesaSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [atualizada] = await db.update(despesas).set(parsed.data).where(eq(despesas.id, Number(req.params.id))).returning();
  if (!atualizada) return res.status(404).json({ error: 'Despesa não encontrada' });
  res.json(atualizada);
});

router.delete('/despesas/:id', async (req, res) => {
  await db.delete(despesas).where(eq(despesas.id, Number(req.params.id)));
  res.json({ ok: true });
});

router.get('/receitas', async (_req, res) => {
  const lista = await db.select().from(receitas).orderBy(desc(receitas.dataReceita));
  res.json(lista);
});

router.post('/receitas', async (req, res) => {
  const parsed = receitaSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [nova] = await db.insert(receitas).values(parsed.data).returning();
  res.status(201).json(nova);
});

router.put('/receitas/:id', async (req, res) => {
  const parsed = receitaSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [atualizada] = await db.update(receitas).set(parsed.data).where(eq(receitas.id, Number(req.params.id))).returning();
  if (!atualizada) return res.status(404).json({ error: 'Receita não encontrada' });
  res.json(atualizada);
});

router.delete('/receitas/:id', async (req, res) => {
  await db.delete(receitas).where(eq(receitas.id, Number(req.params.id)));
  res.json({ ok: true });
});

router.get('/resumo', async (req, res) => {
  const { de, ate } = req.query;
  const dataDe = de ? new Date(String(de)) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const dataAte = ate ? new Date(String(ate)) : new Date();

  const [vendasResumo] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${vendas.valorVenda}), 0)`,
      qtd: sql<number>`COUNT(*)`,
      comissoes: sql<string>`COALESCE(SUM(${vendas.comissao}), 0)`,
    })
    .from(vendas)
    .where(and(eq(vendas.status, 'concluida'), gte(vendas.dataVenda, dataDe), lte(vendas.dataVenda, dataAte)));

  const [despesasResumo] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${despesas.valor}), 0)`,
      pagas: sql<string>`COALESCE(SUM(CASE WHEN ${despesas.pago} THEN ${despesas.valor} ELSE 0 END), 0)`,
      pendentes: sql<string>`COALESCE(SUM(CASE WHEN NOT ${despesas.pago} THEN ${despesas.valor} ELSE 0 END), 0)`,
    })
    .from(despesas)
    .where(and(gte(despesas.dataDespesa, dataDe), lte(despesas.dataDespesa, dataAte)));

  const [receitasResumo] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${receitas.valor}), 0)`,
    })
    .from(receitas)
    .where(and(gte(receitas.dataReceita, dataDe), lte(receitas.dataReceita, dataAte)));

  const [estoqueResumo] = await db
    .select({
      total: sql<number>`COUNT(*)`,
      disponiveis: sql<number>`COUNT(*) FILTER (WHERE ${veiculos.status} = 'disponivel')`,
      reservados: sql<number>`COUNT(*) FILTER (WHERE ${veiculos.status} = 'reservado')`,
      vendidos: sql<number>`COUNT(*) FILTER (WHERE ${veiculos.status} = 'vendido')`,
      capitalEstoque: sql<string>`COALESCE(SUM(CASE WHEN ${veiculos.status} != 'vendido' THEN ${veiculos.precoCompra} ELSE 0 END), 0)`,
    })
    .from(veiculos);

  const totalVendas = Number(vendasResumo.total);
  const totalDespesas = Number(despesasResumo.total);
  const totalReceitas = Number(receitasResumo.total);
  const lucro = totalVendas + totalReceitas - totalDespesas;

  res.json({
    periodo: { de: dataDe, ate: dataAte },
    vendas: vendasResumo,
    despesas: despesasResumo,
    receitas: receitasResumo,
    estoque: estoqueResumo,
    lucroEstimado: lucro.toFixed(2),
  });
});

router.get('/fluxo-caixa', async (req, res) => {
  const { de, ate } = req.query;
  const dataDe = de ? new Date(String(de)) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const dataAte = ate ? new Date(String(ate)) : new Date();

  const vendasMov = await db
    .select({
      tipo: sql<string>`'venda'`,
      data: vendas.dataVenda,
      descricao: sql<string>`'Venda #' || ${vendas.id}`,
      valor: vendas.valorVenda,
      pago: sql<boolean>`true`,
    })
    .from(vendas)
    .where(and(eq(vendas.status, 'concluida'), gte(vendas.dataVenda, dataDe), lte(vendas.dataVenda, dataAte)));

  const despesasMov = await db
    .select({
      tipo: sql<string>`'despesa'`,
      data: despesas.dataDespesa,
      descricao: despesas.descricao,
      valor: despesas.valor,
      pago: despesas.pago,
    })
    .from(despesas)
    .where(and(gte(despesas.dataDespesa, dataDe), lte(despesas.dataDespesa, dataAte)));

  const receitasMov = await db
    .select({
      tipo: sql<string>`'receita'`,
      data: receitas.dataReceita,
      descricao: receitas.descricao,
      valor: receitas.valor,
      pago: receitas.recebido,
    })
    .from(receitas)
    .where(and(gte(receitas.dataReceita, dataDe), lte(receitas.dataReceita, dataAte)));

  const fluxo = [...vendasMov, ...receitasMov, ...despesasMov].sort(
    (a, b) => new Date(b.data).getTime() - new Date(a.data).getTime(),
  );

  res.json(fluxo);
});

export default router;
