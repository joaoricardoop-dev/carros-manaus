import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { vendas, veiculos, clientes, users, contratoTemplates, contratosGerados } from '../db/schema.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { upload, saveFile, deleteFile } from '../lib/storage.js';
import {
  gerarContrato, gerarContratoDeTemplate, renderTemplateHtml,
  TEMPLATES_PADRAO, VARIAVEIS_CONTRATO, papelTimbradoPadrao,
  type TipoContrato, type PapelTimbradoResolvido,
} from '../lib/contratos.js';
import { getPapel, papelResolvido, savePapel } from '../lib/papel.js';

const TIPOS: TipoContrato[] = ['compra-venda', 'recibo-venda', 'recibo-reserva', 'termo-garantia', 'termo-entrega'];

// Dados de preview: usa a 1ª venda real se houver, senão um exemplo.
async function dadosPreviewContrato(): Promise<any> {
  const [venda] = await db.select().from(vendas).limit(1);
  if (venda) {
    const [veiculo] = await db.select().from(veiculos).where(eq(veiculos.id, venda.veiculoId)).limit(1);
    const [cliente] = await db.select().from(clientes).where(eq(clientes.id, venda.clienteId)).limit(1);
    if (veiculo && cliente) return { venda, veiculo, cliente };
  }
  const [v0] = await db.select().from(veiculos).limit(1);
  return {
    venda: { valorVenda: '89900', formaPagamento: 'pix', entrada: '0', dataVenda: new Date() },
    veiculo: v0 ?? { marca: 'Toyota', modelo: 'Corolla', versao: 'XEi', anoFabricacao: 2022, anoModelo: 2023, cor: 'Prata', placa: 'ABC-1D23', chassi: '9BR00000000000000', renavam: '00000000000', km: 42000, combustivel: 'Flex', cambio: 'Automático' },
    cliente: { nome: 'João da Silva', tipo: 'pf', documento: '000.000.000-00', rg: '0000000', endereco: 'Rua Exemplo, 123', cidade: 'Manaus', uf: 'AM', telefone: '(92) 99999-9999', email: 'joao@exemplo.com', cnhNumero: '00000000000' },
  };
}

function resolverPapelBody(p: any): PapelTimbradoResolvido {
  return { ...papelTimbradoPadrao(), ...p, logoPath: null } as PapelTimbradoResolvido;
}

// ═══ /api/contratos ══════════════════════════════════════════════════════════
const router = Router();
router.use(requireAuth);

router.get('/tipos', (_req, res) => {
  res.json([
    { id: 'compra-venda', nome: 'Contrato de compra e venda' },
    { id: 'recibo-venda', nome: 'Recibo de pagamento' },
    { id: 'recibo-reserva', nome: 'Recibo de sinal / reserva' },
    { id: 'termo-garantia', nome: 'Termo de garantia (90 dias)' },
    { id: 'termo-entrega', nome: 'Termo de entrega e vistoria' },
  ]);
});

router.get('/:vendaId/:tipo', async (req, res) => {
  const tipo = req.params.tipo as TipoContrato;
  const [v] = await db.select().from(vendas).where(eq(vendas.id, Number(req.params.vendaId))).limit(1);
  if (!v) return res.status(404).json({ error: 'Venda não encontrada' });
  const [veiculo] = await db.select().from(veiculos).where(eq(veiculos.id, v.veiculoId)).limit(1);
  const [cliente] = await db.select().from(clientes).where(eq(clientes.id, v.clienteId)).limit(1);
  const [vendedor] = v.vendedorId ? await db.select().from(users).where(eq(users.id, v.vendedorId)).limit(1) : [null];
  if (!veiculo || !cliente) return res.status(404).json({ error: 'Dados incompletos' });

  await db.insert(contratosGerados).values({ veiculoId: veiculo.id, vendaId: v.id, tipo, geradoPor: req.auth?.userId ?? null });

  const [tpl] = await db.select().from(contratoTemplates).where(eq(contratoTemplates.tipo, tipo)).limit(1);
  const papel = await papelResolvido();
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${tipo}-venda-${v.id}.pdf"`);
  const doc = tpl
    ? gerarContratoDeTemplate(tipo, tpl.corpo, { venda: v, veiculo, cliente, vendedor }, papel)
    : gerarContrato(tipo, { venda: v, veiculo, cliente, vendedor }, papel);
  doc.pipe(res);
  doc.end();
});

export default router;

// ═══ /api/contrato-templates ═════════════════════════════════════════════════
export const contratoTemplatesRouter = Router();
contratoTemplatesRouter.use(requireAuth);

contratoTemplatesRouter.get('/', async (_req, res) => {
  const templates = await db.select().from(contratoTemplates).orderBy(contratoTemplates.id);
  res.json({ templates, variaveis: VARIAVEIS_CONTRATO });
});

contratoTemplatesRouter.get('/:id', async (req, res) => {
  const [t] = await db.select().from(contratoTemplates).where(eq(contratoTemplates.id, Number(req.params.id))).limit(1);
  if (!t) return res.status(404).json({ error: 'Template não encontrado' });
  res.json(t);
});

contratoTemplatesRouter.put('/:id', requireRole('admin'), async (req, res) => {
  const set: any = { atualizadoEm: new Date() };
  if (req.body.nome != null) set.nome = req.body.nome;
  if (req.body.corpo != null) set.corpo = req.body.corpo;
  const [upd] = await db.update(contratoTemplates).set(set).where(eq(contratoTemplates.id, Number(req.params.id))).returning();
  if (!upd) return res.status(404).json({ error: 'Template não encontrado' });
  res.json(upd);
});

contratoTemplatesRouter.post('/:id/reset', requireRole('admin'), async (req, res) => {
  const [t] = await db.select().from(contratoTemplates).where(eq(contratoTemplates.id, Number(req.params.id))).limit(1);
  if (!t) return res.status(404).json({ error: 'Template não encontrado' });
  const padrao = (TEMPLATES_PADRAO as any)[t.tipo];
  if (!padrao) return res.status(400).json({ error: 'Sem padrão para este tipo' });
  const [upd] = await db.update(contratoTemplates).set({ nome: padrao.nome, corpo: padrao.corpo, atualizadoEm: new Date() }).where(eq(contratoTemplates.id, t.id)).returning();
  res.json(upd);
});

contratoTemplatesRouter.post('/:id/preview', async (req, res) => {
  const [t] = await db.select().from(contratoTemplates).where(eq(contratoTemplates.id, Number(req.params.id))).limit(1);
  if (!t) return res.status(404).json({ error: 'Template não encontrado' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="preview-${t.tipo}.pdf"`);
  const doc = gerarContratoDeTemplate(t.tipo as TipoContrato, req.body.corpo ?? t.corpo, await dadosPreviewContrato(), await papelResolvido());
  doc.pipe(res);
  doc.end();
});

contratoTemplatesRouter.post('/:id/preview-html', async (req, res) => {
  const [t] = await db.select().from(contratoTemplates).where(eq(contratoTemplates.id, Number(req.params.id))).limit(1);
  if (!t) return res.status(404).json({ error: 'Template não encontrado' });
  const papel = req.body.papel ? resolverPapelBody(req.body.papel) : await papelResolvido();
  const html = renderTemplateHtml(t.tipo as TipoContrato, req.body.corpo ?? t.corpo, await dadosPreviewContrato(), papel);
  res.json({ html });
});

// ═══ /api/papel-timbrado ═════════════════════════════════════════════════════
export const papelTimbradoRouter = Router();
papelTimbradoRouter.use(requireAuth);

papelTimbradoRouter.get('/', async (_req, res) => res.json(await getPapel()));

papelTimbradoRouter.put('/', requireRole('admin'), async (req, res) => {
  const atual = await getPapel();
  const novo = { ...atual, ...req.body, empresa: { ...atual.empresa, ...(req.body.empresa ?? {}) } };
  await savePapel(novo);
  res.json(novo);
});

papelTimbradoRouter.post('/reset', requireRole('admin'), async (_req, res) => {
  const padrao = papelTimbradoPadrao();
  await savePapel(padrao);
  res.json(padrao);
});

papelTimbradoRouter.post('/logo', requireRole('admin'), upload.single('logo'), async (req, res) => {
  const f = req.file;
  if (!f) return res.status(400).json({ error: 'Nenhum arquivo enviado' });
  if (!/^image\/(png|jpe?g)$/i.test(f.mimetype)) return res.status(400).json({ error: 'Use PNG ou JPG (o PDF não suporta SVG/WebP)' });
  const saved = await saveFile(f.buffer, f.originalname);
  const novo = { ...(await getPapel()), logoUrl: saved.url, mostrarLogo: true };
  await savePapel(novo);
  res.status(201).json(novo);
});

papelTimbradoRouter.delete('/logo', requireRole('admin'), async (_req, res) => {
  const atual = await getPapel();
  if (atual.logoUrl) await deleteFile(atual.logoUrl);
  const novo = { ...atual, logoUrl: null, mostrarLogo: false };
  await savePapel(novo);
  res.json(novo);
});
