import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { eq, sql } from 'drizzle-orm';
import { db } from './index.js';
import {
  users, clientes, veiculos, veiculoFotos, pagamentosCompra, vendas, despesas,
  veiculoDocumentos, socios, aportes, veiculoSocios, contratoTemplates, papelTimbrado,
} from './schema.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Strings ISO de data viram Date (colunas timestamp do Drizzle esperam Date).
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
function reviveDates(obj: any): any {
  if (Array.isArray(obj)) return obj.map(reviveDates);
  if (obj && typeof obj === 'object') {
    const o: any = {};
    for (const [k, v] of Object.entries(obj)) {
      o[k] = typeof v === 'string' && ISO.test(v) ? new Date(v) : reviveDates(v);
    }
    return o;
  }
  return obj;
}

// Depois de inserir com ids explícitos, alinha a sequence pra próximos inserts.
async function resetSeq(table: string) {
  await db.execute(
    sql.raw(`SELECT setval(pg_get_serial_sequence('"${table}"','id'), (SELECT COALESCE(MAX(id), 1) FROM "${table}"), true)`),
  );
}

export async function seedAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL ?? 'admin@vexamotors.com';
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'admin123';
  const name = process.env.SEED_ADMIN_NAME ?? 'Administrador';

  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing.length === 0) {
    const passwordHash = await bcrypt.hash(password, 10);
    await db.insert(users).values({ email, passwordHash, name, role: 'admin' });
    console.log(`✓ Admin criado: ${email} (senha: ${password})`);
  }
  // Vendedor de exemplo (paridade com o preview).
  const vEmail = 'vendedor@vexamotors.com';
  const ve = await db.select().from(users).where(eq(users.email, vEmail)).limit(1);
  if (ve.length === 0) {
    await db.insert(users).values({
      email: vEmail, passwordHash: await bcrypt.hash('vendedor123', 10), name: 'Vendedor', role: 'vendedor',
    });
  }
}

// Semeia o estoque/financeiro de fábrica (8 veículos, fornecedor, compra+despesas
// do BMW, templates de contrato, papel timbrado). Idempotente: só roda em DB vazio.
export async function seedDemo() {
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(veiculos);
  if (Number(count) > 0) return;

  const raw = JSON.parse(readFileSync(join(__dirname, 'seed-data.json'), 'utf8'));
  const d = reviveDates(raw);

  if (d.clientes?.length) await db.insert(clientes).values(d.clientes);
  if (d.veiculos?.length) await db.insert(veiculos).values(d.veiculos);
  if (d.fotos?.length) await db.insert(veiculoFotos).values(d.fotos);
  if (d.pagamentosCompra?.length) await db.insert(pagamentosCompra).values(d.pagamentosCompra);
  if (d.despesas?.length) await db.insert(despesas).values(d.despesas);
  if (d.documentos?.length) await db.insert(veiculoDocumentos).values(d.documentos);
  if (d.socios?.length) await db.insert(socios).values(d.socios);
  if (d.vendas?.length) await db.insert(vendas).values(d.vendas);
  if (d.aportes?.length) await db.insert(aportes).values(d.aportes);
  if (d.veiculoSocios?.length) await db.insert(veiculoSocios).values(d.veiculoSocios);
  if (d.contratoTemplates?.length) await db.insert(contratoTemplates).values(d.contratoTemplates);
  if (d.papelTimbrado) await db.insert(papelTimbrado).values(d.papelTimbrado);

  for (const t of [
    'clientes', 'veiculos', 'veiculo_fotos', 'pagamentos_compra', 'despesas',
    'veiculo_documentos', 'socios', 'vendas', 'aportes', 'veiculo_socios',
    'contrato_templates', 'papel_timbrado',
  ]) {
    await resetSeq(t);
  }
  console.log(`✓ Seed demo aplicado: ${d.veiculos?.length ?? 0} veículos`);
}
