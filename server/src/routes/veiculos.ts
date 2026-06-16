import { Router } from 'express';
import { z } from 'zod';
import { and, eq, desc, asc, inArray } from 'drizzle-orm';
import { db } from '../db/index.js';
import {
  veiculos, veiculoFotos, veiculoDocumentos, despesas, vendas, pagamentosCompra,
  interessados, clientes, users, contratosGerados, contasPagar,
} from '../db/schema.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { upload, saveFile, deleteFile } from '../lib/storage.js';

const router = Router();

const veiculoSchema = z.object({
  marca: z.string().min(1),
  modelo: z.string().min(1),
  versao: z.string().optional().nullable(),
  anoFabricacao: z.coerce.number().int().min(1900).max(2100),
  anoModelo: z.coerce.number().int().min(1900).max(2100),
  cor: z.string().min(1),
  placa: z.string().optional().nullable(),
  chassi: z.string().optional().nullable(),
  renavam: z.string().optional().nullable(),
  km: z.coerce.number().int().min(0).default(0),
  combustivel: z.string().min(1),
  cambio: z.string().min(1),
  portas: z.coerce.number().int().min(2).max(6).default(4),
  precoCompra: z.coerce.string(),
  precoVenda: z.coerce.string(),
  precoFipe: z.coerce.string().optional().nullable(),
  fipeCodigo: z.string().optional().nullable(),
  status: z.enum(['disponivel', 'reservado', 'vendido', 'manutencao']).default('disponivel'),
  destaque: z.coerce.boolean().default(false),
  descricao: z.string().optional().nullable(),
  opcionais: z.array(z.string()).default([]),
  fornecedorId: z.coerce.number().int().optional().nullable(),
});

// Economics de um veículo (idêntico ao preview).
function calcEconomics(v: any, despesasV: any[], vendaV: any | null) {
  const compra = Number(v.precoCompra);
  const venda = Number(v.precoVenda);
  const fipe = Number(v.precoFipe ?? 0);
  const totalDespesas = despesasV.reduce((s, d) => s + Number(d.valor), 0);
  const custoTotal = compra + totalDespesas;
  const margemBruta = venda - compra;
  const margemLiquida = venda - custoTotal;
  const margemPct = compra > 0 ? (margemLiquida / compra) * 100 : 0;
  const fimEstoque = v.dataVenda ? new Date(v.dataVenda) : new Date();
  const diasEmEstoque = Math.max(0, Math.floor((fimEstoque.getTime() - new Date(v.dataEntrada).getTime()) / 86400000));
  const valorVendido = vendaV ? Number(vendaV.valorVenda) : null;
  const margemReal = valorVendido !== null ? valorVendido - custoTotal : null;
  const fipeDelta = fipe > 0 ? venda - fipe : null;
  return {
    compra, venda, fipe, fipeDelta, despesasTotal: totalDespesas, despesasQtd: despesasV.length,
    custoTotal, margemBruta, margemLiquida, margemPct, margemReal, valorVendido, diasEmEstoque, statusEstoque: v.status,
  };
}

const groupBy = <T,>(rows: T[], key: (r: T) => number) => {
  const m = new Map<number, T[]>();
  for (const r of rows) { const k = key(r); if (!m.has(k)) m.set(k, []); m.get(k)!.push(r); }
  return m;
};

router.use(requireAuth);

// LISTA: veículos + fotos + economics + contadores
router.get('/', async (_req, res) => {
  const [veics, fotos, desps, vends, inter] = await Promise.all([
    db.select().from(veiculos).orderBy(desc(veiculos.createdAt)),
    db.select().from(veiculoFotos).orderBy(asc(veiculoFotos.ordem)),
    db.select().from(despesas),
    db.select().from(vendas),
    db.select().from(interessados),
  ]);
  const fotosBy = groupBy(fotos, (f) => f.veiculoId);
  const despBy = groupBy(desps, (d) => d.veiculoId as number);
  const interBy = groupBy(inter.filter((i) => i.veiculoId != null), (i) => i.veiculoId as number);
  const vendaBy = new Map(vends.map((v) => [v.veiculoId, v]));
  res.json(veics.map((v) => {
    const dv = despBy.get(v.id) ?? [];
    return {
      ...v,
      fotos: fotosBy.get(v.id) ?? [],
      economics: calcEconomics(v, dv, vendaBy.get(v.id) ?? null),
      interessadosQtd: (interBy.get(v.id) ?? []).length,
      despesasQtd: dv.length,
    };
  }));
});

// FULL: tudo do veículo agregado
router.get('/:id/full', async (req, res) => {
  const id = Number(req.params.id);
  const [v] = await db.select().from(veiculos).where(eq(veiculos.id, id)).limit(1);
  if (!v) return res.status(404).json({ error: 'Veículo não encontrado' });
  const [fotos, docs, desps, inter, contratos, pag, venda] = await Promise.all([
    db.select().from(veiculoFotos).where(eq(veiculoFotos.veiculoId, id)).orderBy(asc(veiculoFotos.ordem)),
    db.select().from(veiculoDocumentos).where(eq(veiculoDocumentos.veiculoId, id)),
    db.select().from(despesas).where(eq(despesas.veiculoId, id)).orderBy(desc(despesas.dataDespesa)),
    db.select().from(interessados).where(eq(interessados.veiculoId, id)).orderBy(desc(interessados.createdAt)),
    db.select().from(contratosGerados).where(eq(contratosGerados.veiculoId, id)),
    db.select().from(pagamentosCompra).where(eq(pagamentosCompra.veiculoId, id)).limit(1),
    db.select().from(vendas).where(eq(vendas.veiculoId, id)).limit(1),
  ]);
  const fornecedor = v.fornecedorId ? (await db.select().from(clientes).where(eq(clientes.id, v.fornecedorId)).limit(1))[0] ?? null : null;
  const vendaRow = venda[0] ?? null;
  const cliente = vendaRow ? (await db.select().from(clientes).where(eq(clientes.id, vendaRow.clienteId)).limit(1))[0] ?? null : null;
  const vendedor = vendaRow?.vendedorId ? (await db.select().from(users).where(eq(users.id, vendaRow.vendedorId)).limit(1))[0] ?? null : null;
  res.json({
    ...v,
    fotos, documentos: docs, despesas: desps, interessados: inter,
    contratosGerados: contratos.map((c) => ({ id: c.id, tipo: c.tipo, createdAt: c.createdAt })),
    fornecedor, pagamentoCompra: pag[0] ?? null, venda: vendaRow, cliente,
    vendedor: vendedor ? { id: vendedor.id, name: vendedor.name } : null,
    economics: calcEconomics(v, desps, vendaRow),
  });
});

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const [v] = await db.select().from(veiculos).where(eq(veiculos.id, id)).limit(1);
  if (!v) return res.status(404).json({ error: 'Veículo não encontrado' });
  const fotos = await db.select().from(veiculoFotos).where(eq(veiculoFotos.veiculoId, id)).orderBy(asc(veiculoFotos.ordem));
  res.json({ ...v, fotos });
});

router.post('/', async (req, res) => {
  const parsed = veiculoSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [novo] = await db.insert(veiculos).values(parsed.data as any).returning();
  res.status(201).json(novo);
});

router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = veiculoSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [upd] = await db.update(veiculos).set({ ...(parsed.data as any), updatedAt: new Date() }).where(eq(veiculos.id, id)).returning();
  if (!upd) return res.status(404).json({ error: 'Veículo não encontrado' });
  res.json(upd);
});

router.delete('/:id', requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id);
  const fotos = await db.select().from(veiculoFotos).where(eq(veiculoFotos.veiculoId, id));
  await Promise.all(fotos.map((f) => deleteFile(f.url)));
  await db.delete(veiculos).where(eq(veiculos.id, id)); // cascade remove fotos/docs/despesas/etc
  res.json({ ok: true });
});

// ─── Ações em lote ──────────────────────────────────────────────────────────
router.post('/bulk/delete', requireRole('admin'), async (req, res) => {
  const ids: number[] = Array.isArray(req.body?.ids) ? req.body.ids.map(Number) : [];
  if (!ids.length) return res.status(400).json({ error: 'Nenhum veículo selecionado' });
  await db.delete(veiculos).where(inArray(veiculos.id, ids));
  res.json({ ok: true, removidos: ids.length });
});

router.post('/bulk/status', requireRole('admin'), async (req, res) => {
  const ids: number[] = Array.isArray(req.body?.ids) ? req.body.ids.map(Number) : [];
  const status = String(req.body?.status ?? '');
  if (!ids.length) return res.status(400).json({ error: 'Nenhum veículo selecionado' });
  if (!['disponivel', 'reservado', 'vendido', 'manutencao'].includes(status)) return res.status(400).json({ error: 'Status inválido' });
  const upd = await db.update(veiculos).set({ status, updatedAt: new Date() }).where(inArray(veiculos.id, ids)).returning({ id: veiculos.id });
  res.json({ ok: true, atualizados: upd.length });
});

router.post('/bulk/destaque', requireRole('admin'), async (req, res) => {
  const ids: number[] = Array.isArray(req.body?.ids) ? req.body.ids.map(Number) : [];
  const destaque = !!req.body?.destaque;
  if (!ids.length) return res.status(400).json({ error: 'Nenhum veículo selecionado' });
  const upd = await db.update(veiculos).set({ destaque, updatedAt: new Date() }).where(inArray(veiculos.id, ids)).returning({ id: veiculos.id });
  res.json({ ok: true, atualizados: upd.length });
});

// ─── Fotos ────────────────────────────────────────────────────────────────
router.post('/:id/fotos', upload.array('fotos', 20), async (req, res) => {
  const id = Number(req.params.id);
  const files = (req.files as Express.Multer.File[]) ?? [];
  if (!files.length) return res.status(400).json({ error: 'Nenhuma foto enviada' });
  const atual = await db.select().from(veiculoFotos).where(eq(veiculoFotos.veiculoId, id));
  const ordemBase = atual.reduce((m, f) => Math.max(m, f.ordem), -1);
  const salvas = await Promise.all(files.map((f) => saveFile(f.buffer, f.originalname)));
  const inseridas = await db.insert(veiculoFotos).values(
    salvas.map((s, i) => ({ veiculoId: id, url: s.url, ordem: ordemBase + 1 + i })),
  ).returning();
  res.status(201).json(inseridas);
});

router.delete('/:id/fotos/:fotoId', async (req, res) => {
  const fotoId = Number(req.params.fotoId);
  const [foto] = await db.select().from(veiculoFotos).where(eq(veiculoFotos.id, fotoId)).limit(1);
  if (foto) { await deleteFile(foto.url); await db.delete(veiculoFotos).where(eq(veiculoFotos.id, fotoId)); }
  res.json({ ok: true });
});

// ─── Despesas (vinculadas a veículo) ─────────────────────────────────────────
router.get('/:id/despesas', async (req, res) => {
  const id = Number(req.params.id);
  res.json(await db.select().from(despesas).where(eq(despesas.veiculoId, id)).orderBy(desc(despesas.dataDespesa)));
});

router.post('/:id/despesas', async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body ?? {};
  const dataDespesa = new Date(b.dataDespesa ?? Date.now());
  const [nova] = await db.insert(despesas).values({
    veiculoId: id, descricao: b.descricao, categoria: b.categoria ?? 'outros', valor: String(b.valor),
    dataDespesa, dataPagamento: b.dataPagamento ? new Date(b.dataPagamento) : null,
    formaPagamento: b.formaPagamento ?? null, pago: !!b.pago, observacoes: b.observacoes ?? null,
  }).returning();
  // Espelho em Contas a Pagar
  const [veic] = await db.select().from(veiculos).where(eq(veiculos.id, id)).limit(1);
  await db.insert(contasPagar).values({
    fornecedorId: null, veiculoId: id, despesaId: nova.id, descricao: nova.descricao,
    categoria: nova.categoria ?? 'outros', valor: String(nova.valor), parcela: 1, totalParcelas: 1,
    vencimento: nova.dataDespesa, dataPagamento: nova.pago ? (nova.dataPagamento ?? new Date()) : null,
    status: nova.pago ? 'pago' : 'em_aberto', banco: nova.formaPagamento ?? null,
    observacoes: `Despesa #${nova.id} · ${veic ? veic.marca + ' ' + veic.modelo : 'veículo'}`,
  });
  res.status(201).json(nova);
});

// ─── Documentos do veículo ──────────────────────────────────────────────────
router.get('/:id/documentos', async (req, res) => {
  const id = Number(req.params.id);
  res.json(await db.select().from(veiculoDocumentos).where(eq(veiculoDocumentos.veiculoId, id)).orderBy(desc(veiculoDocumentos.createdAt)));
});

router.post('/:id/documentos', upload.array('arquivos', 10), async (req, res) => {
  const id = Number(req.params.id);
  const files = (req.files as Express.Multer.File[]) ?? [];
  const tipo = (req.body.tipo as string) || 'outro';
  const observacoes = (req.body.observacoes as string) || null;
  const salvos = await Promise.all(files.map((f) => saveFile(f.buffer, f.originalname).then((s) => ({ s, f }))));
  const inseridos = salvos.length
    ? await db.insert(veiculoDocumentos).values(salvos.map(({ s, f }) => ({
        veiculoId: id, tipo, nome: f.originalname, url: s.url,
        mimeType: f.mimetype, tamanhoBytes: f.size, observacoes,
      }))).returning()
    : [];
  res.status(201).json(inseridos);
});

router.delete('/:id/documentos/:docId', async (req, res) => {
  const docId = Number(req.params.docId);
  const [doc] = await db.select().from(veiculoDocumentos).where(eq(veiculoDocumentos.id, docId)).limit(1);
  if (doc) { await deleteFile(doc.url); await db.delete(veiculoDocumentos).where(eq(veiculoDocumentos.id, docId)); }
  res.json({ ok: true });
});

// ─── Interessados ───────────────────────────────────────────────────────────
router.post('/:id/interessados', async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body ?? {};
  const [novo] = await db.insert(interessados).values({
    veiculoId: id, nome: b.nome, telefone: b.telefone, email: b.email ?? null, mensagem: b.mensagem ?? null,
    origem: b.origem ?? 'site', status: 'novo',
  }).returning();
  res.status(201).json({ ok: true, id: novo.id });
});

// ─── Pagamento de compra ─────────────────────────────────────────────────────
router.put('/:id/pagamento-compra', async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body ?? {};
  const [existe] = await db.select().from(pagamentosCompra).where(eq(pagamentosCompra.veiculoId, id)).limit(1);
  const dados: any = {
    fornecedorId: b.fornecedorId != null ? Number(b.fornecedorId) : existe?.fornecedorId ?? null,
    valor: b.valor != null ? String(b.valor) : undefined,
    formaPagamento: b.formaPagamento, entrada: b.entrada != null ? String(b.entrada) : undefined,
    parcelas: b.parcelas != null ? Number(b.parcelas) : undefined,
    valorParcela: b.valorParcela != null ? String(b.valorParcela) : undefined,
    banco: b.banco, observacoes: b.observacoes,
    ...(b.dataCompra ? { dataCompra: new Date(b.dataCompra) } : {}),
  };
  Object.keys(dados).forEach((k) => dados[k] === undefined && delete dados[k]);
  if (!existe) {
    const [novo] = await db.insert(pagamentosCompra).values({
      veiculoId: id, valor: String(b.valor ?? '0'), formaPagamento: b.formaPagamento ?? 'transferencia',
      ...dados,
    } as any).returning();
    return res.status(201).json(novo);
  }
  const [upd] = await db.update(pagamentosCompra).set(dados).where(eq(pagamentosCompra.id, existe.id)).returning();
  res.json(upd);
});

// ─── Venda ────────────────────────────────────────────────────────────────
router.put('/:id/venda', async (req, res) => {
  const id = Number(req.params.id);
  const [veic] = await db.select().from(veiculos).where(eq(veiculos.id, id)).limit(1);
  if (!veic) return res.status(404).json({ error: 'Veículo não encontrado' });
  const b = req.body ?? {};
  const statusToVeiculo = (s: string) => (s === 'concluida' ? 'vendido' : s === 'pendente' ? 'reservado' : 'disponivel');

  const [existe] = await db.select().from(vendas).where(eq(vendas.veiculoId, id)).limit(1);
  if (!existe) {
    const dataVenda = new Date(b.dataVenda ?? Date.now());
    const [nova] = await db.insert(vendas).values({
      veiculoId: id, clienteId: Number(b.clienteId), vendedorId: b.vendedorId ? Number(b.vendedorId) : null,
      valorVenda: String(b.valorVenda), formaPagamento: b.formaPagamento ?? 'transferencia',
      entrada: b.entrada != null ? String(b.entrada) : '0', parcelas: b.parcelas != null ? Number(b.parcelas) : 0,
      valorParcela: b.valorParcela != null ? String(b.valorParcela) : null, banco: b.banco ?? null,
      comissao: b.comissao != null ? String(b.comissao) : '0', observacoes: b.observacoes ?? null,
      status: b.status ?? 'concluida', dataVenda,
    }).returning();
    await db.update(veiculos).set({
      status: statusToVeiculo(nova.status), dataVenda: nova.status === 'concluida' ? dataVenda : null, updatedAt: new Date(),
    }).where(eq(veiculos.id, id));
    return res.status(201).json(nova);
  }
  const set: any = {};
  for (const k of ['clienteId', 'vendedorId', 'parcelas']) if (b[k] != null) set[k] = Number(b[k]);
  for (const k of ['valorVenda', 'entrada', 'valorParcela', 'comissao']) if (b[k] != null) set[k] = String(b[k]);
  for (const k of ['formaPagamento', 'banco', 'observacoes', 'status']) if (b[k] != null) set[k] = b[k];
  if (b.dataVenda) set.dataVenda = new Date(b.dataVenda);
  const [upd] = await db.update(vendas).set(set).where(eq(vendas.id, existe.id)).returning();
  if (b.status) {
    await db.update(veiculos).set({
      status: statusToVeiculo(b.status), dataVenda: b.status === 'concluida' ? upd.dataVenda : null, updatedAt: new Date(),
    }).where(eq(veiculos.id, id));
  }
  res.json(upd);
});

router.delete('/:id/venda', async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(vendas).where(eq(vendas.veiculoId, id));
  await db.update(veiculos).set({ status: 'disponivel', dataVenda: null, updatedAt: new Date() }).where(eq(veiculos.id, id));
  res.json({ ok: true });
});

export default router;

// ═══ Routers auxiliares (prefixos próprios) ══════════════════════════════════

// /api/despesas
export const despesasRouter = Router();
despesasRouter.use(requireAuth);
despesasRouter.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const b: any = { ...req.body };
  if (b.valor != null) b.valor = String(b.valor);
  if (b.dataDespesa) b.dataDespesa = new Date(b.dataDespesa);
  if (b.dataPagamento) b.dataPagamento = new Date(b.dataPagamento);
  const [upd] = await db.update(despesas).set(b).where(eq(despesas.id, id)).returning();
  if (!upd) return res.status(404).json({ error: 'Despesa não encontrada' });
  // Sincroniza conta a pagar espelho
  const [cp] = await db.select().from(contasPagar).where(eq(contasPagar.despesaId, id)).limit(1);
  if (cp) {
    await db.update(contasPagar).set({
      descricao: upd.descricao, categoria: upd.categoria ?? cp.categoria, valor: String(upd.valor),
      vencimento: upd.dataDespesa, banco: upd.formaPagamento ?? cp.banco,
      status: upd.pago ? 'pago' : 'em_aberto',
      dataPagamento: upd.pago ? (upd.dataPagamento ?? cp.dataPagamento ?? new Date()) : null,
    }).where(eq(contasPagar.id, cp.id));
  }
  res.json(upd);
});
despesasRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  await db.delete(contasPagar).where(eq(contasPagar.despesaId, id));
  await db.delete(despesas).where(eq(despesas.id, id));
  res.json({ ok: true });
});

// /api/interessados
export const interessadosRouter = Router();
interessadosRouter.use(requireAuth);
interessadosRouter.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const [upd] = await db.update(interessados).set({ ...req.body, ultimaInteracao: new Date() }).where(eq(interessados.id, id)).returning();
  if (!upd) return res.status(404).json({ error: 'Interessado não encontrado' });
  res.json(upd);
});
interessadosRouter.delete('/:id', async (req, res) => {
  await db.delete(interessados).where(eq(interessados.id, Number(req.params.id)));
  res.json({ ok: true });
});

// /api/pagamentos-compra
export const pagamentosCompraRouter = Router();
pagamentosCompraRouter.use(requireAuth);
pagamentosCompraRouter.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const b: any = {};
  if (req.body.valor != null) b.valor = String(req.body.valor);
  if (req.body.dataCompra) b.dataCompra = new Date(req.body.dataCompra);
  if (req.body.observacoes !== undefined) b.observacoes = req.body.observacoes;
  const [upd] = await db.update(pagamentosCompra).set(b).where(eq(pagamentosCompra.id, id)).returning();
  if (!upd) return res.status(404).json({ error: 'Pagamento não encontrado' });
  res.json(upd);
});

// /api/placa
export const placaRouter = Router();
placaRouter.get('/:placa', requireAuth, (req, res) => {
  const placa = String(req.params.placa).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z]{3}\d[A-Z\d]\d{2}$|^[A-Z]{3}\d{4}$/.test(placa)) return res.status(400).json({ error: 'Formato de placa inválido' });
  const marcas = [
    { marca: 'Toyota', modelos: ['Corolla', 'Yaris', 'Hilux', 'Etios'] },
    { marca: 'Honda', modelos: ['Civic', 'Fit', 'HR-V', 'City'] },
    { marca: 'Volkswagen', modelos: ['T-Cross', 'Polo', 'Virtus', 'Nivus'] },
    { marca: 'Chevrolet', modelos: ['Onix', 'Tracker', 'S10', 'Cruze'] },
    { marca: 'Hyundai', modelos: ['HB20', 'Creta', 'Tucson'] },
    { marca: 'Fiat', modelos: ['Pulse', 'Argo', 'Cronos', 'Toro'] },
  ];
  const m = marcas[placa.charCodeAt(0) % marcas.length];
  const modelo = m.modelos[placa.charCodeAt(1) % m.modelos.length];
  const cores = ['Prata', 'Preto', 'Branco', 'Cinza', 'Vermelho', 'Azul'];
  const ano = 2018 + (placa.charCodeAt(2) % 6);
  res.json({
    placa, marca: m.marca, modelo, versao: null, anoFabricacao: ano, anoModelo: ano + 1,
    cor: cores[placa.charCodeAt(3) % cores.length], combustivel: 'flex',
    chassi: `9BR${placa}`, renavam: String(10000000000 + (placa.charCodeAt(0) * 7777777)),
    municipio: 'Manaus', uf: 'AM', _mock: true,
  });
});
