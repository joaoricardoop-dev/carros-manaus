import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import authRoutes from './routes/auth.js';
import veiculosRoutes, { despesasRouter, interessadosRouter, pagamentosCompraRouter, placaRouter } from './routes/veiculos.js';
import documentosRoutes from './routes/documentos.js';
import clientesRoutes from './routes/clientes.js';
import vendasRoutes from './routes/vendas.js';
import financeiroRoutes from './routes/financeiro.js';
import leadsRoutes from './routes/leads.js';
import fipeRoutes from './routes/fipe.js';
import filesRoutes from './routes/files.js';
import usuariosRoutes from './routes/usuarios.js';
import contratosRoutes, { contratoTemplatesRouter, papelTimbradoRouter } from './routes/contratos.js';
import economicsRoutes from './routes/economics.js';
import negociacoesRoutes from './routes/negociacoes.js';
import comissoesRoutes from './routes/comissoes.js';
import contasRoutes from './routes/contas.js';
import metasRoutes from './routes/metas.js';
import biRoutes from './routes/bi.js';
import fluxoRoutes from './routes/fluxo.js';
import sociosRoutes, { aportesRouter } from './routes/socios.js';
import { STORAGE_INFO } from './lib/storage.js';
import { seedAdmin, seedDemo } from './db/seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.use('/uploads', filesRoutes);

app.get('/api/health', (_req, res) => res.json({ ok: true, ts: Date.now(), storage: STORAGE_INFO.driver }));

app.use('/api/auth', authRoutes);
app.use('/api/veiculos', veiculosRoutes);
app.use('/api/clientes', clientesRoutes);
app.use('/api/vendas', vendasRoutes);
app.use('/api/financeiro', financeiroRoutes);
app.use('/api/leads', leadsRoutes);
app.use('/api/fipe', fipeRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/contratos', contratosRoutes);
app.use('/api/economics', economicsRoutes);
app.use('/api/negociacoes', negociacoesRoutes);
app.use('/api/comissoes', comissoesRoutes);
app.use('/api/contas', contasRoutes);
app.use('/api/metas', metasRoutes);
app.use('/api/bi', biRoutes);
app.use('/api/fluxo', fluxoRoutes);
app.use('/api/socios', sociosRoutes);
app.use('/api/aportes', aportesRouter);
app.use('/api/documentos', documentosRoutes);
app.use('/api/despesas', despesasRouter);
app.use('/api/interessados', interessadosRouter);
app.use('/api/pagamentos-compra', pagamentosCompraRouter);
app.use('/api/placa', placaRouter);
app.use('/api/contrato-templates', contratoTemplatesRouter);
app.use('/api/papel-timbrado', papelTimbradoRouter);

if (process.env.NODE_ENV === 'production') {
  const clientDist = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }
}

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[erro]', err);
  res.status(500).json({ error: err.message ?? 'Erro interno' });
});

const PORT = Number(process.env.PORT ?? 3000);

(async () => {
  try {
    await seedAdmin();
    await seedDemo();
  } catch (err) {
    console.warn('Seed falhou (banco ainda não migrado?):', err);
  }
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`✓ Carros Manaus API em http://0.0.0.0:${PORT}`);
    console.log(`✓ Storage driver: ${STORAGE_INFO.driver}`);
  });
})();
