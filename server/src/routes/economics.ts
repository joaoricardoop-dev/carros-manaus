import { Router } from 'express';
import { eq, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { veiculos, vendas, despesas } from '../db/schema.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/', async (_req, res) => {
  // Buscar todos os veículos com agregado de despesas
  const lista = await db
    .select({
      veiculo: veiculos,
      despesasTotal: sql<string>`COALESCE((SELECT SUM(${despesas.valor}) FROM ${despesas} WHERE ${despesas.veiculoId} = ${veiculos.id}), 0)`,
      despesasQtd: sql<number>`COALESCE((SELECT COUNT(*) FROM ${despesas} WHERE ${despesas.veiculoId} = ${veiculos.id}), 0)`,
      valorVendido: sql<string | null>`(SELECT ${vendas.valorVenda} FROM ${vendas} WHERE ${vendas.veiculoId} = ${veiculos.id} AND ${vendas.status} = 'concluida' LIMIT 1)`,
    })
    .from(veiculos);

  const agora = Date.now();
  const veiculosCalc = lista.map((row) => {
    const v = row.veiculo;
    const compra = Number(v.precoCompra) || 0;
    const venda = Number(v.precoVenda) || 0;
    const fipe = Number(v.precoFipe ?? 0);
    const despTotal = Number(row.despesasTotal) || 0;
    const custoTotal = compra + despTotal;
    const margemBruta = venda - compra;
    const margemLiquida = venda - custoTotal;
    const margemPct = custoTotal > 0 ? (margemLiquida / custoTotal) * 100 : 0;
    const fipeDelta = fipe > 0 ? ((venda - fipe) / fipe) * 100 : null;
    const valorVendido = row.valorVendido ? Number(row.valorVendido) : null;
    const margemReal = valorVendido !== null ? valorVendido - custoTotal : null;
    const dataEntrada = v.dataEntrada ? new Date(v.dataEntrada).getTime() : agora;
    const diasEmEstoque = Math.max(0, Math.floor((agora - dataEntrada) / 86400000));

    return {
      veiculo: {
        id: v.id,
        marca: v.marca,
        modelo: v.modelo,
        versao: v.versao,
        anoModelo: v.anoModelo,
        placa: v.placa,
        status: v.status,
      },
      compra,
      venda,
      fipe,
      fipeDelta,
      despesasTotal: despTotal,
      despesasQtd: row.despesasQtd,
      custoTotal,
      margemBruta,
      margemLiquida,
      margemPct,
      margemReal,
      valorVendido,
      diasEmEstoque,
      statusEstoque: v.status,
    };
  });

  // Ordenar por dias em estoque desc (mais antigos no estoque primeiro), só ativos
  const ativos = veiculosCalc.filter((r) => r.statusEstoque !== 'vendido');
  const vendidos = veiculosCalc.filter((r) => r.statusEstoque === 'vendido');

  // Consolidado
  const capitalParado = ativos.reduce((s, r) => s + r.custoTotal, 0);
  const qtdEstoque = ativos.filter((r) => r.statusEstoque === 'disponivel').length;
  const qtdReservado = ativos.filter((r) => r.statusEstoque === 'reservado').length;
  const qtdVendido = vendidos.length;
  const tempoMedioEstoque = ativos.length > 0
    ? Math.round(ativos.reduce((s, r) => s + r.diasEmEstoque, 0) / ativos.length)
    : 0;
  const margemMediaPct = ativos.length > 0
    ? (ativos.reduce((s, r) => s + r.margemPct, 0) / ativos.length).toFixed(1)
    : '0';
  const lucroRealizado = vendidos.reduce((s, r) => s + (r.margemReal ?? 0), 0);
  const margemRealMediaPct = vendidos.length > 0
    ? (vendidos.reduce((s, r) => {
        const base = r.custoTotal;
        return s + (base > 0 ? ((r.margemReal ?? 0) / base) * 100 : 0);
      }, 0) / vendidos.length).toFixed(1)
    : '0';

  res.json({
    consolidado: {
      capitalParado: capitalParado.toFixed(2),
      qtdEstoque,
      qtdReservado,
      qtdVendido,
      tempoMedioEstoque,
      margemMediaPct,
      lucroRealizado: lucroRealizado.toFixed(2),
      margemRealMediaPct,
    },
    veiculos: [...ativos, ...vendidos].sort((a, b) => b.diasEmEstoque - a.diasEmEstoque),
  });
});

export default router;
