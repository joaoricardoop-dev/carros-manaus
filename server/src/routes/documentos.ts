import { Router } from 'express';
import { db } from '../db/index.js';
import { veiculoDocumentos, veiculos } from '../db/schema.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

// Base central: todos os documentos de veículos com info do veículo embutida + stats.
router.get('/', async (req, res) => {
  const veiculoFiltro = req.query.veiculoId ? Number(req.query.veiculoId) : null;
  const tipoFiltro = req.query.tipo ? String(req.query.tipo) : null;
  const q = (req.query.q as string)?.toLowerCase();

  const [docs, veics] = await Promise.all([
    db.select().from(veiculoDocumentos),
    db.select().from(veiculos),
  ]);
  const veicMap = new Map(veics.map((v) => [v.id, v]));

  let lista = docs;
  if (veiculoFiltro != null) lista = lista.filter((d) => d.veiculoId === veiculoFiltro);
  if (tipoFiltro) lista = lista.filter((d) => d.tipo === tipoFiltro);

  const enriquecidos = lista
    .map((d) => {
      const v = veicMap.get(d.veiculoId);
      return { ...d, veiculo: v ? { id: v.id, marca: v.marca, modelo: v.modelo, placa: v.placa, anoModelo: v.anoModelo, status: v.status } : null };
    })
    .filter((d) => !q || (
      d.nome.toLowerCase().includes(q) || d.tipo.toLowerCase().includes(q) ||
      (d.observacoes ?? '').toLowerCase().includes(q) ||
      `${d.veiculo?.marca ?? ''} ${d.veiculo?.modelo ?? ''} ${d.veiculo?.placa ?? ''}`.toLowerCase().includes(q)
    ))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const tipos = Object.entries(docs.reduce<Record<string, number>>((acc, d) => { acc[d.tipo] = (acc[d.tipo] ?? 0) + 1; return acc; }, {}))
    .map(([tipo, count]) => ({ tipo, count }));
  const veiculosComDocs = Object.entries(docs.reduce<Record<number, number>>((acc, d) => { acc[d.veiculoId] = (acc[d.veiculoId] ?? 0) + 1; return acc; }, {}))
    .map(([vid, count]) => { const v = veicMap.get(Number(vid)); return v ? { veiculoId: v.id, marca: v.marca, modelo: v.modelo, placa: v.placa, count } : null; })
    .filter(Boolean).sort((a: any, b: any) => b.count - a.count);

  res.json({
    documentos: enriquecidos, total: docs.length, totalFiltrado: enriquecidos.length,
    tamanhoTotalBytes: docs.reduce((s, d) => s + (d.tamanhoBytes ?? 0), 0), tipos, veiculosComDocs,
  });
});

export default router;
