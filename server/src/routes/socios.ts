import { Router } from 'express';
import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { socios, aportes, veiculoSocios, veiculos, despesas, vendas } from '../db/schema.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { gerarDemonstrativoSocio, renderDemonstrativoHtml } from '../lib/contratos.js';
import { papelResolvido } from '../lib/papel.js';

// ─── Rateio de custo/lucro por carro pro sócio (idêntico ao preview) ─────────
async function calcularResultadoSocio(socioId: number): Promise<any | null> {
  const [socio] = await db.select().from(socios).where(eq(socios.id, socioId)).limit(1);
  if (!socio) return null;

  const [participacoes, veics, desps, vends, aps] = await Promise.all([
    db.select().from(veiculoSocios).where(eq(veiculoSocios.socioId, socioId)),
    db.select().from(veiculos),
    db.select().from(despesas),
    db.select().from(vendas),
    db.select().from(aportes).where(eq(aportes.socioId, socioId)),
  ]);
  const veicMap = new Map(veics.map((v) => [v.id, v]));

  const veiculosRes = participacoes.map((vs) => {
    const v = veicMap.get(vs.veiculoId);
    const pct = Number(vs.percentual) / 100;
    const compra = v ? Number(v.precoCompra) : 0;
    const despesasArr = desps
      .filter((d) => d.veiculoId === vs.veiculoId)
      .map((d) => ({ descricao: d.descricao, categoria: d.categoria, valor: Number(d.valor), data: d.dataDespesa ?? d.createdAt }));
    const despesasTotal = despesasArr.reduce((s, d) => s + d.valor, 0);
    const custoTotal = compra + despesasTotal;
    const venda = vends.find((vd) => vd.veiculoId === vs.veiculoId);
    const vendido = !!venda || v?.status === 'vendido';
    const receita = vendido && venda ? Number(venda.valorVenda) : (v ? Number(v.precoVenda) : 0);
    const lucro = receita - custoTotal;
    return {
      veiculoId: vs.veiculoId, marca: v?.marca ?? '—', modelo: v?.modelo ?? '—', versao: v?.versao ?? null,
      placa: v?.placa ?? null, anoModelo: v?.anoModelo ?? null, status: v?.status ?? '—',
      percentual: Number(vs.percentual), valorAportado: Number(vs.valorAportado ?? 0),
      compra, despesas: despesasArr, despesasTotal, custoTotal, receita, lucro, vendido,
      custoSocio: custoTotal * pct, despesasSocio: despesasTotal * pct, compraSocio: compra * pct,
      receitaSocio: receita * pct, lucroSocio: lucro * pct,
    };
  });

  const totais = veiculosRes.reduce(
    (acc, v) => ({
      compraSocio: acc.compraSocio + v.compraSocio, despesasSocio: acc.despesasSocio + v.despesasSocio,
      custoSocio: acc.custoSocio + v.custoSocio, receitaSocio: acc.receitaSocio + v.receitaSocio,
      lucroSocio: acc.lucroSocio + v.lucroSocio,
      lucroRealizado: acc.lucroRealizado + (v.vendido ? v.lucroSocio : 0),
      lucroProjetado: acc.lucroProjetado + (!v.vendido ? v.lucroSocio : 0),
    }),
    { compraSocio: 0, despesasSocio: 0, custoSocio: 0, receitaSocio: 0, lucroSocio: 0, lucroRealizado: 0, lucroProjetado: 0 },
  );
  const aportesGerais = aps.filter((a) => a.tipo === 'aporte_geral').reduce((s, a) => s + Number(a.valor), 0);
  const retiradas = aps.filter((a) => a.tipo === 'retirada').reduce((s, a) => s + Number(a.valor), 0);
  const roiPct = totais.custoSocio > 0 ? (totais.lucroSocio / totais.custoSocio) * 100 : 0;

  return {
    socio: { id: socio.id, nome: socio.nome, email: socio.email ?? null, telefone: socio.telefone ?? null },
    veiculos: veiculosRes,
    totais: { ...totais, roiPct, aportesGerais, retiradas },
  };
}

// ═══ /api/socios ═════════════════════════════════════════════════════════════
const router = Router();
router.use(requireAuth);

router.get('/', async (_req, res) => {
  const lista = await db.select().from(socios).orderBy(socios.id);
  res.json(lista);
});

router.post('/', async (req, res) => {
  const { nome, email, telefone, observacoes } = req.body ?? {};
  if (!nome?.trim()) return res.status(400).json({ error: 'Nome obrigatório' });
  const [novo] = await db.insert(socios).values({
    nome: nome.trim(), email: email ?? null, telefone: telefone ?? null, observacoes: observacoes ?? null,
  }).returning();
  res.status(201).json(novo);
});

router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const { nome, email, telefone, observacoes } = req.body ?? {};
  const [upd] = await db.update(socios).set({
    ...(nome !== undefined ? { nome } : {}), ...(email !== undefined ? { email } : {}),
    ...(telefone !== undefined ? { telefone } : {}), ...(observacoes !== undefined ? { observacoes } : {}),
  }).where(eq(socios.id, id)).returning();
  if (!upd) return res.status(404).json({ error: 'Sócio não encontrado' });
  res.json(upd);
});

router.delete('/:id', requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id);
  const [s] = await db.select().from(socios).where(eq(socios.id, id)).limit(1);
  if (!s) return res.status(404).json({ error: 'Sócio não encontrado' });
  const apsRemovidos = await db.select().from(aportes).where(eq(aportes.socioId, id));
  // FKs com onDelete cascade já removem aportes/veiculoSocios; deletamos o sócio.
  await db.delete(socios).where(eq(socios.id, id));
  res.json({ ok: true, aportesRemovidos: apsRemovidos.length });
});

router.get('/:id/resultado', async (req, res) => {
  const r = await calcularResultadoSocio(Number(req.params.id));
  if (!r) return res.status(404).json({ error: 'Sócio não encontrado' });
  res.json(r);
});

router.get('/:id/resultado/pdf', async (req, res) => {
  const r = await calcularResultadoSocio(Number(req.params.id));
  if (!r) return res.status(404).json({ error: 'Sócio não encontrado' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="demonstrativo-${r.socio.nome.replace(/\s+/g, '-').toLowerCase()}.pdf"`);
  const doc = gerarDemonstrativoSocio(r, await papelResolvido());
  doc.pipe(res);
  doc.end();
});

router.get('/:id/resultado/html', async (req, res) => {
  const r = await calcularResultadoSocio(Number(req.params.id));
  if (!r) return res.status(404).json({ error: 'Sócio não encontrado' });
  res.json({ html: renderDemonstrativoHtml(r, await papelResolvido()) });
});

// ═══ /api/aportes ════════════════════════════════════════════════════════════
const jsonAporte = (a: any) => ({ ...a, valor: Number(a.valor), percentual: a.percentual != null ? Number(a.percentual) : null });

export const aportesRouter = Router();
aportesRouter.use(requireAuth);

aportesRouter.get('/', async (_req, res) => {
  const [aps, sos, veics] = await Promise.all([
    db.select().from(aportes), db.select().from(socios), db.select().from(veiculos),
  ]);
  const socioMap = new Map(sos.map((s) => [s.id, s]));
  const veicMap = new Map(veics.map((v) => [v.id, v]));
  const lista = aps.map((a) => {
    const s = a.socioId != null ? socioMap.get(a.socioId) : null;
    const v = a.veiculoId != null ? veicMap.get(a.veiculoId) : null;
    return { ...jsonAporte(a), socio: s ? { id: s.id, nome: s.nome } : null, veiculo: v ? { id: v.id, marca: v.marca, modelo: v.modelo } : null };
  }).sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  res.json(lista);
});

aportesRouter.post('/', async (req, res) => {
  const { tipo, socioId, veiculoId, valor, percentual, data, descricao } = req.body ?? {};
  if (!['caixa_inicial', 'aporte_geral', 'aporte_veiculo', 'retirada'].includes(tipo)) return res.status(400).json({ error: 'Tipo inválido' });
  if (!Number(valor) || Number(valor) <= 0) return res.status(400).json({ error: 'Valor deve ser maior que zero' });
  if ((tipo === 'aporte_geral' || tipo === 'aporte_veiculo' || tipo === 'retirada') && !socioId) return res.status(400).json({ error: 'Informe o sócio' });
  if (tipo === 'aporte_veiculo' && (!veiculoId || !percentual)) return res.status(400).json({ error: 'Para aporte em veículo, informe veículo e percentual' });

  const [novo] = await db.insert(aportes).values({
    tipo, socioId: socioId ?? null, veiculoId: veiculoId ?? null,
    valor: String(Number(valor)), percentual: percentual ? String(Number(percentual)) : null,
    data: data ? new Date(data) : new Date(), descricao: descricao ?? null,
  }).returning();

  if (tipo === 'aporte_veiculo' && veiculoId && percentual) {
    const [existe] = await db.select().from(veiculoSocios).where(and(eq(veiculoSocios.veiculoId, veiculoId), eq(veiculoSocios.socioId, socioId))).limit(1);
    if (existe) {
      await db.update(veiculoSocios).set({ percentual: String(Number(percentual)), valorAportado: String(Number(valor)) }).where(eq(veiculoSocios.id, existe.id));
    } else {
      await db.insert(veiculoSocios).values({ veiculoId, socioId, percentual: String(Number(percentual)), valorAportado: String(Number(valor)) });
    }
  }
  res.status(201).json(jsonAporte(novo));
});

aportesRouter.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const [orig] = await db.select().from(aportes).where(eq(aportes.id, id)).limit(1);
  if (!orig) return res.status(404).json({ error: 'Aporte não encontrado' });
  const set: any = {};
  if (req.body.valor != null) set.valor = String(Number(req.body.valor));
  if (req.body.data) set.data = new Date(req.body.data);
  if (req.body.descricao !== undefined) set.descricao = req.body.descricao;
  if (req.body.percentual != null) set.percentual = String(Number(req.body.percentual));
  const [upd] = await db.update(aportes).set(set).where(eq(aportes.id, id)).returning();

  if (upd.tipo === 'aporte_veiculo' && upd.veiculoId && upd.socioId) {
    const [vs] = await db.select().from(veiculoSocios).where(and(eq(veiculoSocios.veiculoId, upd.veiculoId), eq(veiculoSocios.socioId, upd.socioId))).limit(1);
    if (vs) await db.update(veiculoSocios).set({
      ...(upd.percentual != null ? { percentual: String(Number(upd.percentual)) } : {}), valorAportado: String(Number(upd.valor)),
    }).where(eq(veiculoSocios.id, vs.id));
  }
  res.json(jsonAporte(upd));
});

aportesRouter.delete('/:id', requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id);
  const [a] = await db.select().from(aportes).where(eq(aportes.id, id)).limit(1);
  if (!a) return res.status(404).json({ error: 'Aporte não encontrado' });
  await db.delete(aportes).where(eq(aportes.id, id));
  if (a.tipo === 'aporte_veiculo' && a.veiculoId && a.socioId) {
    await db.delete(veiculoSocios).where(and(eq(veiculoSocios.veiculoId, a.veiculoId), eq(veiculoSocios.socioId, a.socioId)));
  }
  res.json({ ok: true });
});

export default router;
