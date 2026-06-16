import { Router } from 'express';
import { z } from 'zod';
import { eq, desc } from 'drizzle-orm';
import { db } from '../db/index.js';
import { vendas, veiculos, clientes, users } from '../db/schema.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const vendaSchema = z.object({
  veiculoId: z.coerce.number().int(),
  clienteId: z.coerce.number().int(),
  vendedorId: z.coerce.number().int().optional().nullable(),
  valorVenda: z.coerce.string(),
  formaPagamento: z.enum(['dinheiro', 'pix', 'transferencia', 'financiamento', 'cartao', 'misto']),
  entrada: z.coerce.string().default('0'),
  parcelas: z.coerce.number().int().default(0),
  valorParcela: z.coerce.string().optional().nullable(),
  banco: z.string().optional().nullable(),
  comissao: z.coerce.string().default('0'),
  observacoes: z.string().optional().nullable(),
  status: z.enum(['pendente', 'concluida', 'cancelada']).default('concluida'),
  dataVenda: z.coerce.date().default(() => new Date()),
});

router.get('/', async (_req, res) => {
  const lista = await db
    .select({
      venda: vendas,
      veiculo: { id: veiculos.id, marca: veiculos.marca, modelo: veiculos.modelo, anoModelo: veiculos.anoModelo, placa: veiculos.placa },
      cliente: { id: clientes.id, nome: clientes.nome, documento: clientes.documento },
      vendedor: { id: users.id, name: users.name },
    })
    .from(vendas)
    .leftJoin(veiculos, eq(vendas.veiculoId, veiculos.id))
    .leftJoin(clientes, eq(vendas.clienteId, clientes.id))
    .leftJoin(users, eq(vendas.vendedorId, users.id))
    .orderBy(desc(vendas.dataVenda));
  res.json(lista.map((r) => ({ ...r.venda, veiculo: r.veiculo, cliente: r.cliente, vendedor: r.vendedor })));
});

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const [r] = await db
    .select({
      venda: vendas,
      veiculo: veiculos,
      cliente: clientes,
      vendedor: { id: users.id, name: users.name },
    })
    .from(vendas)
    .leftJoin(veiculos, eq(vendas.veiculoId, veiculos.id))
    .leftJoin(clientes, eq(vendas.clienteId, clientes.id))
    .leftJoin(users, eq(vendas.vendedorId, users.id))
    .where(eq(vendas.id, id))
    .limit(1);
  if (!r) return res.status(404).json({ error: 'Venda não encontrada' });
  res.json({ ...r.venda, veiculo: r.veiculo, cliente: r.cliente, vendedor: r.vendedor });
});

router.post('/', async (req, res) => {
  const parsed = vendaSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const [veiculo] = await db.select().from(veiculos).where(eq(veiculos.id, parsed.data.veiculoId)).limit(1);
  if (!veiculo) return res.status(400).json({ error: 'Veículo não existe' });
  if (veiculo.status === 'vendido') return res.status(400).json({ error: 'Veículo já vendido' });

  const [nova] = await db.insert(vendas).values(parsed.data).returning();
  if (parsed.data.status === 'concluida') {
    await db.update(veiculos).set({ status: 'vendido', updatedAt: new Date() }).where(eq(veiculos.id, parsed.data.veiculoId));
  } else if (parsed.data.status === 'pendente') {
    await db.update(veiculos).set({ status: 'reservado', updatedAt: new Date() }).where(eq(veiculos.id, parsed.data.veiculoId));
  }
  res.status(201).json(nova);
});

router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = vendaSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [atual] = await db.select().from(vendas).where(eq(vendas.id, id)).limit(1);
  if (!atual) return res.status(404).json({ error: 'Venda não encontrada' });
  const [atualizada] = await db.update(vendas).set(parsed.data).where(eq(vendas.id, id)).returning();

  if (parsed.data.status && parsed.data.status !== atual.status) {
    const novoStatusVeiculo =
      parsed.data.status === 'concluida' ? 'vendido' : parsed.data.status === 'cancelada' ? 'disponivel' : 'reservado';
    await db.update(veiculos).set({ status: novoStatusVeiculo, updatedAt: new Date() }).where(eq(veiculos.id, atual.veiculoId));
  }

  res.json(atualizada);
});

router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const [v] = await db.select().from(vendas).where(eq(vendas.id, id)).limit(1);
  if (!v) return res.status(404).json({ error: 'Venda não encontrada' });
  await db.delete(vendas).where(eq(vendas.id, id));
  await db.update(veiculos).set({ status: 'disponivel', updatedAt: new Date() }).where(eq(veiculos.id, v.veiculoId));
  res.json({ ok: true });
});

export default router;
