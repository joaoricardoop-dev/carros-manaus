import { Router } from 'express';
import { z } from 'zod';
import { eq, desc } from 'drizzle-orm';
import { db } from '../db/index.js';
import { negociacoes, veiculos, clientes, users } from '../db/schema.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const negociacaoSchema = z.object({
  veiculoId: z.coerce.number().int().optional().nullable(),
  clienteId: z.coerce.number().int().optional().nullable(),
  leadId: z.coerce.number().int().optional().nullable(),
  vendedorId: z.coerce.number().int().optional().nullable(),
  precoAnunciado: z.coerce.string().optional().nullable(),
  proposta: z.coerce.string().optional().nullable(),
  desconto: z.coerce.string().optional().nullable(),
  entrada: z.coerce.string().optional().nullable(),
  formaPagamento: z.string().optional().nullable(),
  financiamento: z.coerce.boolean().default(false),
  banco: z.string().optional().nullable(),
  trocaVeiculo: z.string().optional().nullable(),
  valorTroca: z.coerce.string().optional().nullable(),
  status: z.enum(['lead', 'em_negociacao', 'proposta', 'aguardando_financ', 'aprovada', 'fechada', 'perdida']).default('lead'),
  proximaAcao: z.string().optional().nullable(),
  dataProxContato: z.coerce.date().optional().nullable(),
  observacoes: z.string().optional().nullable(),
  dataAbertura: z.coerce.date().optional(),
});

router.get('/', async (_req, res) => {
  const lista = await db
    .select({
      neg: negociacoes,
      veiculo: { id: veiculos.id, marca: veiculos.marca, modelo: veiculos.modelo, versao: veiculos.versao, placa: veiculos.placa, precoVenda: veiculos.precoVenda },
      cliente: { id: clientes.id, nome: clientes.nome, telefone: clientes.telefone, email: clientes.email },
      vendedor: { id: users.id, name: users.name },
    })
    .from(negociacoes)
    .leftJoin(veiculos, eq(negociacoes.veiculoId, veiculos.id))
    .leftJoin(clientes, eq(negociacoes.clienteId, clientes.id))
    .leftJoin(users, eq(negociacoes.vendedorId, users.id))
    .orderBy(desc(negociacoes.dataAbertura));
  res.json(lista.map((r) => ({ ...r.neg, veiculo: r.veiculo, cliente: r.cliente, vendedor: r.vendedor })));
});

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const [r] = await db
    .select({
      neg: negociacoes,
      veiculo: veiculos,
      cliente: clientes,
      vendedor: { id: users.id, name: users.name },
    })
    .from(negociacoes)
    .leftJoin(veiculos, eq(negociacoes.veiculoId, veiculos.id))
    .leftJoin(clientes, eq(negociacoes.clienteId, clientes.id))
    .leftJoin(users, eq(negociacoes.vendedorId, users.id))
    .where(eq(negociacoes.id, id))
    .limit(1);
  if (!r) return res.status(404).json({ error: 'Negociação não encontrada' });
  res.json({ ...r.neg, veiculo: r.veiculo, cliente: r.cliente, vendedor: r.vendedor });
});

router.post('/', async (req, res) => {
  const parsed = negociacaoSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const data: any = { ...parsed.data };
  if (data.proposta && data.precoAnunciado) {
    data.desconto = String(Number(data.precoAnunciado) - Number(data.proposta));
  }
  const [nova] = await db.insert(negociacoes).values(data).returning();
  res.status(201).json(nova);
});

router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = negociacaoSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const data: any = { ...parsed.data, updatedAt: new Date() };
  if (data.proposta && data.precoAnunciado) {
    data.desconto = String(Number(data.precoAnunciado) - Number(data.proposta));
  }
  const [atualizada] = await db.update(negociacoes).set(data).where(eq(negociacoes.id, id)).returning();
  if (!atualizada) return res.status(404).json({ error: 'Negociação não encontrada' });
  res.json(atualizada);
});

router.delete('/:id', async (req, res) => {
  await db.delete(negociacoes).where(eq(negociacoes.id, Number(req.params.id)));
  res.json({ ok: true });
});

export default router;
