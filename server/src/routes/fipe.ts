import { Router } from 'express';
import { listarMarcas, listarModelos, listarAnos, consultarPreco } from '../lib/fipe.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/marcas', async (req, res) => {
  try {
    const tipo = (req.query.tipo as 'carros' | 'motos' | 'caminhoes') ?? 'carros';
    res.json(await listarMarcas(tipo));
  } catch (err) {
    res.status(502).json({ error: 'Falha ao consultar FIPE', detail: String(err) });
  }
});

router.get('/marcas/:marca/modelos', async (req, res) => {
  try {
    res.json(await listarModelos(req.params.marca, (req.query.tipo as string) ?? 'carros'));
  } catch (err) {
    res.status(502).json({ error: 'Falha ao consultar FIPE', detail: String(err) });
  }
});

router.get('/marcas/:marca/modelos/:modelo/anos', async (req, res) => {
  try {
    res.json(await listarAnos(req.params.marca, req.params.modelo, (req.query.tipo as string) ?? 'carros'));
  } catch (err) {
    res.status(502).json({ error: 'Falha ao consultar FIPE', detail: String(err) });
  }
});

router.get('/marcas/:marca/modelos/:modelo/anos/:ano', async (req, res) => {
  try {
    res.json(
      await consultarPreco(req.params.marca, req.params.modelo, req.params.ano, (req.query.tipo as string) ?? 'carros'),
    );
  } catch (err) {
    res.status(502).json({ error: 'Falha ao consultar FIPE', detail: String(err) });
  }
});

export default router;
