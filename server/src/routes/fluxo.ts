import { Router } from 'express';
import { db } from '../db/index.js';
import { aportes, socios, veiculos, pagamentosCompra, despesas, vendas } from '../db/schema.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const CDI_PADRAO_ANUAL = 0.1265;

type Mov = {
  origem: 'aporte' | 'compra' | 'despesa' | 'venda';
  origemId: number; tipo: string; categoria: string; sinal: number;
  valor: number; data: Date; descricao: string | null;
  socioId?: number | null; socio?: { id: number; nome: string } | null;
  veiculoId?: number | null; veiculo?: { id: number; marca: string; modelo: string } | null;
  saldoApos?: number;
};

// Monta a lista única de movimentos do fundo a partir das tabelas do Postgres,
// no mesmo formato do servidor de preview (aporte +, compra/despesa −, venda +).
async function montarFluxo(): Promise<Mov[]> {
  const [aps, sos, veics, pags, desps, vends] = await Promise.all([
    db.select().from(aportes),
    db.select().from(socios),
    db.select().from(veiculos),
    db.select().from(pagamentosCompra),
    db.select().from(despesas),
    db.select().from(vendas),
  ]);
  const socioMap = new Map(sos.map((s) => [s.id, s]));
  const veicMap = new Map(veics.map((v) => [v.id, v]));
  const vInfo = (id: number | null | undefined) => {
    const v = id != null ? veicMap.get(id) : null;
    return v ? { id: v.id, marca: v.marca, modelo: v.modelo } : null;
  };

  const movs: Mov[] = [];

  for (const a of aps) {
    const socio = a.socioId != null ? socioMap.get(a.socioId) : null;
    const veiculo = a.veiculoId != null ? veicMap.get(a.veiculoId) : null;
    movs.push({
      origem: 'aporte', origemId: a.id, tipo: a.tipo,
      categoria: a.tipo === 'retirada' ? 'Retirada' : 'Aporte',
      sinal: a.tipo === 'retirada' ? -1 : 1,
      valor: Number(a.valor), data: new Date(a.data),
      descricao: a.descricao || (
        a.tipo === 'caixa_inicial' ? 'Caixa inicial do fundo'
        : a.tipo === 'retirada' ? `Retirada — ${socio?.nome ?? 'sócio'}`
        : `Aporte de ${socio?.nome ?? 'sócio'}${veiculo ? ` — ${veiculo.marca} ${veiculo.modelo}` : ''}`
      ),
      socioId: a.socioId, socio: socio ? { id: socio.id, nome: socio.nome } : null,
      veiculoId: a.veiculoId, veiculo: vInfo(a.veiculoId),
    });
  }

  for (const p of pags) {
    const veiculo = veicMap.get(p.veiculoId);
    movs.push({
      origem: 'compra', origemId: p.id, tipo: 'compra_veiculo', categoria: 'Compra de veículo',
      sinal: -1, valor: Number(p.valor), data: new Date(p.dataCompra ?? p.createdAt),
      descricao: veiculo ? `Compra ${veiculo.marca} ${veiculo.modelo}` : 'Compra de veículo',
      veiculoId: p.veiculoId, veiculo: vInfo(p.veiculoId),
    });
  }

  for (const d of desps) {
    movs.push({
      origem: 'despesa', origemId: d.id, tipo: 'despesa', categoria: d.categoria ?? 'Despesa',
      sinal: -1, valor: Number(d.valor), data: new Date(d.dataDespesa ?? d.dataPagamento ?? d.createdAt),
      descricao: d.descricao,
      veiculoId: d.veiculoId, veiculo: vInfo(d.veiculoId),
    });
  }

  for (const vd of vends) {
    const veiculo = veicMap.get(vd.veiculoId);
    movs.push({
      origem: 'venda', origemId: vd.id, tipo: 'venda_veiculo', categoria: 'Venda de veículo',
      sinal: 1, valor: Number(vd.valorVenda), data: new Date(vd.dataVenda ?? vd.createdAt),
      descricao: veiculo ? `Venda ${veiculo.marca} ${veiculo.modelo}` : 'Venda',
      veiculoId: vd.veiculoId, veiculo: vInfo(vd.veiculoId),
    });
  }

  movs.sort((a, b) => a.data.getTime() - b.data.getTime());
  let saldo = 0;
  for (const m of movs) { saldo += m.sinal * m.valor; m.saldoApos = Math.round(saldo * 100) / 100; }
  return movs;
}

router.get('/', async (_req, res) => {
  const movs = await montarFluxo();
  res.json(movs.reverse());
});

router.get('/saldo', async (_req, res) => {
  const movs = await montarFluxo();
  const entradas = movs.filter((m) => m.sinal > 0).reduce((s, m) => s + m.valor, 0);
  const saidas = movs.filter((m) => m.sinal < 0).reduce((s, m) => s + m.valor, 0);
  const vendasT = movs.filter((m) => m.origem === 'venda').reduce((s, m) => s + m.valor, 0);
  const comprasT = movs.filter((m) => m.origem === 'compra').reduce((s, m) => s + m.valor, 0);
  const despesasT = movs.filter((m) => m.origem === 'despesa').reduce((s, m) => s + m.valor, 0);
  const totalAportes = movs.filter((m) => m.origem === 'aporte' && m.sinal > 0).reduce((s, m) => s + m.valor, 0);
  const totalRetiradas = movs.filter((m) => m.origem === 'aporte' && m.sinal < 0).reduce((s, m) => s + m.valor, 0);
  const r2 = (n: number) => Math.round(n * 100) / 100;
  res.json({
    saldo: r2(entradas - saidas), entradas: r2(entradas), saidas: r2(saidas),
    lucroAcumulado: r2(vendasT - comprasT - despesasT),
    breakdown: {
      aportesTotal: r2(totalAportes), retiradasTotal: r2(totalRetiradas),
      vendasTotal: r2(vendasT), comprasTotal: r2(comprasT), despesasTotal: r2(despesasT),
    },
    qtdMovimentos: movs.length,
  });
});

// Evolução: PATRIMÔNIO do fundo (NAV = caixa + estoque a custo) vs CDI.
router.get('/evolucao', async (req, res) => {
  let cdiAnual = req.query.cdi != null ? Number(req.query.cdi) : CDI_PADRAO_ANUAL;
  if (!Number.isFinite(cdiAnual) || 1 + cdiAnual <= 0) cdiAnual = CDI_PADRAO_ANUAL;
  const safe = (n: number, fb = 0) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : fb);

  const movsRaw = await montarFluxo();
  const movs = movsRaw.filter((m) => Number.isFinite(Number(m.valor)));
  if (movs.length === 0) {
    return res.json({ serie: [], cdiAnual, principal: 0, semAportes: true, estoqueAtual: 0, rendimentoFundoPct: 0, rendimentoCdiPct: 0, rendimentoFundoAnualizadoPct: 0, diasDecorridos: 0 });
  }

  const veics = await db.select().from(veiculos);
  const statusMap = new Map(veics.map((v) => [v.id, v.status]));

  const diaDe = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
  movs.sort((a, b) => a.data.getTime() - b.data.getTime());

  // Estoque a custo por carro: compra+despesas; sai inteiro na venda. carConta filtra
  // inventário real (tem compra OU está em estoque) — despesa órfã é baixada do patrimônio.
  const carBasis: Record<number, { dia: number; valor: number }[]> = {};
  const carVendaDia: Record<number, number> = {};
  const carTemCompra: Record<number, boolean> = {};
  for (const m of movs) {
    const vid = m.veiculoId;
    if (vid == null) continue;
    const valor = Number(m.valor);
    if (m.origem === 'compra') { carTemCompra[vid] = true; (carBasis[vid] ??= []).push({ dia: diaDe(m.data), valor }); }
    else if (m.origem === 'despesa') { (carBasis[vid] ??= []).push({ dia: diaDe(m.data), valor }); }
    else if (m.origem === 'venda') { const d = diaDe(m.data); carVendaDia[vid] = carVendaDia[vid] != null ? Math.min(carVendaDia[vid], d) : d; }
  }
  const emEstoqueAgora = (vid: number) => { const s = statusMap.get(vid); return s != null ? s !== 'vendido' : false; };
  const carConta: Record<number, boolean> = {};
  for (const vid of Object.keys(carBasis).map(Number)) carConta[vid] = !!carTemCompra[vid] || emEstoqueAgora(vid);
  const estoqueEm = (t: number) => {
    let total = 0;
    for (const vidStr of Object.keys(carBasis)) {
      const vid = Number(vidStr);
      if (!carConta[vid]) continue;
      if (carVendaDia[vid] != null && t >= carVendaDia[vid]) continue;
      for (const b of carBasis[vid]) if (b.dia <= t) total += b.valor;
    }
    return total;
  };

  const dataInicial = new Date(diaDe(movs[0].data));
  const ultimoMovDia = movs.reduce((mx, m) => Math.max(mx, diaDe(m.data)), diaDe(movs[0].data));
  const dataFinal = new Date(Math.max(diaDe(new Date()), ultimoMovDia));
  const taxaDiaria = Math.pow(1 + cdiAnual, 1 / 365) - 1;

  const serie: any[] = [];
  let caixa = 0;
  const cdiAportado: { valor: number; data: number }[] = [];
  let idx = 0;

  for (let d = new Date(dataInicial); diaDe(d) <= diaDe(dataFinal); d.setDate(d.getDate() + 1)) {
    const t = diaDe(d);
    while (idx < movs.length && diaDe(movs[idx].data) <= t) {
      const m = movs[idx];
      const valor = Number(m.valor);
      caixa += m.sinal * valor;
      if (m.origem === 'aporte') cdiAportado.push({ valor: m.sinal * valor, data: diaDe(m.data) });
      idx++;
    }
    const estoque = estoqueEm(t);
    const nav = caixa + estoque;
    let cdi = 0;
    for (const ap of cdiAportado) {
      const dias = Math.max(0, Math.floor((t - ap.data) / 86400000));
      cdi += ap.valor * Math.pow(1 + taxaDiaria, dias);
    }
    serie.push({
      data: new Date(t).toISOString().slice(0, 10),
      saldoFundo: safe(nav), saldoCaixa: safe(caixa), saldoEstoque: safe(estoque), saldoCdi: safe(cdi),
    });
  }

  const principal = cdiAportado.reduce((s, a) => s + a.valor, 0);
  const ultimo = serie[serie.length - 1];
  const dias = Math.max(1, Math.floor((diaDe(dataFinal) - diaDe(dataInicial)) / 86400000));
  const rendimentoFundo = principal > 0 ? ((ultimo.saldoFundo - principal) / principal) * 100 : 0;
  const rendimentoCdi = principal > 0 ? ((ultimo.saldoCdi - principal) / principal) * 100 : 0;

  res.json({
    serie, cdiAnual, principal: safe(principal), semAportes: principal <= 0,
    estoqueAtual: safe(ultimo.saldoEstoque),
    rendimentoFundoPct: safe(rendimentoFundo), rendimentoCdiPct: safe(rendimentoCdi),
    rendimentoFundoAnualizadoPct: 0, diasDecorridos: dias,
  });
});

export default router;
