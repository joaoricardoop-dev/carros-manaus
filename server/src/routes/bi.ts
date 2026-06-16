import { Router } from 'express';
import { eq, sql, and, gte, lte } from 'drizzle-orm';
import { db } from '../db/index.js';
import { veiculos, vendas, despesas, interessados, negociacoes, contasPagar, contasReceber } from '../db/schema.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

/* ─── BI consolidado: estoque, vendas, pipeline, financeiro, alertas ─── */
router.get('/dashboard', async (req, res) => {
  const { de, ate } = req.query;
  const dataDe = de ? new Date(String(de)) : new Date(new Date().getFullYear(), 0, 1);
  const dataAte = ate ? new Date(String(ate)) : new Date();
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  // ESTOQUE
  const [estoque] = await db
    .select({
      qtdDisponiveis: sql<number>`COUNT(*) FILTER (WHERE ${veiculos.status} = 'disponivel')`,
      qtdReservados: sql<number>`COUNT(*) FILTER (WHERE ${veiculos.status} = 'reservado')`,
      qtdVendidos: sql<number>`COUNT(*) FILTER (WHERE ${veiculos.status} = 'vendido')`,
      valorEstoqueCompra: sql<string>`COALESCE(SUM(CASE WHEN ${veiculos.status} != 'vendido' THEN ${veiculos.precoCompra} ELSE 0 END), 0)`,
      valorEstoqueVenda: sql<string>`COALESCE(SUM(CASE WHEN ${veiculos.status} != 'vendido' THEN ${veiculos.precoVenda} ELSE 0 END), 0)`,
    })
    .from(veiculos);

  // Despesas (CMV) por veículo em estoque
  const [despesasEstoque] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${despesas.valor}), 0)`,
    })
    .from(despesas)
    .leftJoin(veiculos, eq(despesas.veiculoId, veiculos.id))
    .where(sql`${veiculos.status} != 'vendido'`);

  // VENDAS
  const [vendasResumo] = await db
    .select({
      qtd: sql<number>`COUNT(*)`,
      faturamento: sql<string>`COALESCE(SUM(${vendas.valorVenda}), 0)`,
      ticketMedio: sql<string>`COALESCE(AVG(${vendas.valorVenda}), 0)`,
      totalComissoes: sql<string>`COALESCE(SUM(${vendas.comissao}), 0)`,
    })
    .from(vendas)
    .where(and(eq(vendas.status, 'concluida'), gte(vendas.dataVenda, dataDe), lte(vendas.dataVenda, dataAte)));

  // PIPELINE
  const [pipeline] = await db
    .select({
      leads: sql<number>`COUNT(*) FILTER (WHERE ${negociacoes.status} = 'lead')`,
      emNegociacao: sql<number>`COUNT(*) FILTER (WHERE ${negociacoes.status} = 'em_negociacao')`,
      proposta: sql<number>`COUNT(*) FILTER (WHERE ${negociacoes.status} = 'proposta')`,
      aprovadas: sql<number>`COUNT(*) FILTER (WHERE ${negociacoes.status} = 'aprovada')`,
      valorPipeline: sql<string>`COALESCE(SUM(CASE WHEN ${negociacoes.status} IN ('em_negociacao','proposta','aguardando_financ','aprovada') THEN ${negociacoes.proposta} ELSE 0 END), 0)`,
    })
    .from(negociacoes);

  // INTERESSADOS (Leads do site)
  const [leadsResumo] = await db
    .select({
      novos: sql<number>`COUNT(*) FILTER (WHERE ${interessados.status} = 'novo')`,
      contato: sql<number>`COUNT(*) FILTER (WHERE ${interessados.status} = 'contato')`,
      total: sql<number>`COUNT(*)`,
    })
    .from(interessados);

  // FINANCEIRO
  const [aPagar] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${contasPagar.valor}), 0)`,
      qtd: sql<number>`COUNT(*)`,
      atrasadas: sql<number>`COUNT(*) FILTER (WHERE ${contasPagar.status} = 'em_aberto' AND ${contasPagar.vencimento} < CURRENT_DATE)`,
    })
    .from(contasPagar)
    .where(sql`${contasPagar.status} IN ('em_aberto', 'atrasado')`);

  const [aReceber] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${contasReceber.valor}), 0)`,
      qtd: sql<number>`COUNT(*)`,
      atrasadas: sql<number>`COUNT(*) FILTER (WHERE ${contasReceber.status} = 'em_aberto' AND ${contasReceber.vencimento} < CURRENT_DATE)`,
    })
    .from(contasReceber)
    .where(sql`${contasReceber.status} IN ('em_aberto', 'atrasado')`);

  // ANÁLISE POR MARCA (últimos 12 meses)
  const um_ano_atras = new Date();
  um_ano_atras.setFullYear(um_ano_atras.getFullYear() - 1);

  const porMarca = await db
    .select({
      marca: veiculos.marca,
      qtd: sql<number>`COUNT(*)`,
      faturamento: sql<string>`COALESCE(SUM(${vendas.valorVenda}), 0)`,
      custo: sql<string>`COALESCE(SUM(${veiculos.precoCompra}), 0)`,
    })
    .from(vendas)
    .leftJoin(veiculos, eq(vendas.veiculoId, veiculos.id))
    .where(and(eq(vendas.status, 'concluida'), gte(vendas.dataVenda, um_ano_atras)))
    .groupBy(veiculos.marca)
    .orderBy(sql`COUNT(*) DESC`)
    .limit(10);

  // ANÁLISE POR ORIGEM DE LEAD
  const porOrigem = await db
    .select({
      origem: interessados.origem,
      total: sql<number>`COUNT(*)`,
      ganhos: sql<number>`COUNT(*) FILTER (WHERE ${interessados.status} = 'ganho')`,
    })
    .from(interessados)
    .groupBy(interessados.origem);

  // Dias em estoque (média)
  const [diasEstoque] = await db
    .select({
      mediaDias: sql<number>`COALESCE(AVG(EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - ${veiculos.dataEntrada})) / 86400), 0)::int`,
      maxDias: sql<number>`COALESCE(MAX(EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - ${veiculos.dataEntrada})) / 86400), 0)::int`,
      acima60: sql<number>`COUNT(*) FILTER (WHERE ${veiculos.status} = 'disponivel' AND EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - ${veiculos.dataEntrada})) / 86400 > 60)`,
      acima90: sql<number>`COUNT(*) FILTER (WHERE ${veiculos.status} = 'disponivel' AND EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - ${veiculos.dataEntrada})) / 86400 > 90)`,
    })
    .from(veiculos)
    .where(eq(veiculos.status, 'disponivel'));

  const margemPotencial = Number(estoque.valorEstoqueVenda) - Number(estoque.valorEstoqueCompra) - Number(despesasEstoque.total);
  const margemPotencialPct = Number(estoque.valorEstoqueCompra) > 0
    ? (margemPotencial / Number(estoque.valorEstoqueCompra)) * 100
    : 0;

  res.json({
    periodo: { de: dataDe, ate: dataAte },
    estoque: {
      ...estoque,
      despesasEstoque: despesasEstoque.total,
      margemPotencial: margemPotencial.toFixed(2),
      margemPotencialPct: margemPotencialPct.toFixed(2),
    },
    vendas: vendasResumo,
    pipeline,
    leads: leadsResumo,
    financeiro: {
      aPagar,
      aReceber,
    },
    porMarca,
    porOrigem,
    diasEstoque,
  });
});

/* ─── DRE Gerencial ─── */
router.get('/dre', async (req, res) => {
  const ano = Number(req.query.ano ?? new Date().getFullYear());
  const inicio = new Date(ano, 0, 1);
  const fim = new Date(ano + 1, 0, 1);

  // Receita por trimestre (vendas concluídas)
  const receitasPorMes = await db
    .select({
      mes: sql<number>`EXTRACT(MONTH FROM ${vendas.dataVenda})::int`,
      total: sql<string>`COALESCE(SUM(${vendas.valorVenda}), 0)`,
      comissoes: sql<string>`COALESCE(SUM(${vendas.comissao}), 0)`,
    })
    .from(vendas)
    .where(and(eq(vendas.status, 'concluida'), gte(vendas.dataVenda, inicio), lte(vendas.dataVenda, fim)))
    .groupBy(sql`EXTRACT(MONTH FROM ${vendas.dataVenda})`);

  // CMV (custo veículos vendidos)
  const cmvPorMes = await db
    .select({
      mes: sql<number>`EXTRACT(MONTH FROM ${vendas.dataVenda})::int`,
      total: sql<string>`COALESCE(SUM(${veiculos.precoCompra}), 0)`,
    })
    .from(vendas)
    .leftJoin(veiculos, eq(vendas.veiculoId, veiculos.id))
    .where(and(eq(vendas.status, 'concluida'), gte(vendas.dataVenda, inicio), lte(vendas.dataVenda, fim)))
    .groupBy(sql`EXTRACT(MONTH FROM ${vendas.dataVenda})`);

  // Despesas por categoria (mensal)
  const despesasPorCategoriaMes = await db
    .select({
      categoria: despesas.categoria,
      mes: sql<number>`EXTRACT(MONTH FROM ${despesas.dataDespesa})::int`,
      total: sql<string>`COALESCE(SUM(${despesas.valor}), 0)`,
    })
    .from(despesas)
    .where(and(gte(despesas.dataDespesa, inicio), lte(despesas.dataDespesa, fim)))
    .groupBy(despesas.categoria, sql`EXTRACT(MONTH FROM ${despesas.dataDespesa})`);

  // Agrega por trimestre
  const agrupaPorTri = (rows: { mes: number; total: string }[]) => {
    const tri = [0, 0, 0, 0];
    rows.forEach((r) => {
      const t = Math.floor((r.mes - 1) / 3);
      tri[t] += Number(r.total);
    });
    return tri;
  };

  const receitas = agrupaPorTri(receitasPorMes);
  const comissoes = agrupaPorTri(receitasPorMes.map((r) => ({ mes: r.mes, total: r.comissoes })));
  const cmv = agrupaPorTri(cmvPorMes);

  const categorias = ['veiculo', 'operacional', 'salario', 'aluguel', 'marketing', 'imposto', 'outros'];
  const despesasPorCat: Record<string, number[]> = {};
  categorias.forEach((cat) => {
    const rows = despesasPorCategoriaMes.filter((r) => r.categoria === cat);
    despesasPorCat[cat] = agrupaPorTri(rows);
  });

  res.json({
    ano,
    trimestres: ['T1', 'T2', 'T3', 'T4'],
    receitas,
    cmv,
    comissoes,
    despesasPorCategoria: despesasPorCat,
  });
});

export default router;
