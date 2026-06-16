import path from 'node:path';
import fs from 'node:fs';
import { db } from '../db/index.js';
import { papelTimbrado } from '../db/schema.js';
import { papelTimbradoPadrao, type PapelTimbrado, type PapelTimbradoResolvido } from './contratos.js';

const DISK_DIR = path.resolve(process.cwd(), 'uploads');

// Reconstrói o objeto PapelTimbrado (com empresa aninhada) a partir da linha
// singleton no Postgres. Se ainda não há linha, usa o padrão da loja.
export async function getPapel(): Promise<PapelTimbrado> {
  const [row] = await db.select().from(papelTimbrado).limit(1);
  if (!row) return papelTimbradoPadrao();
  return {
    logoUrl: row.logoUrl,
    mostrarLogo: row.mostrarLogo,
    empresa: {
      nome: row.empresaNome ?? '', razaoSocial: row.empresaRazaoSocial ?? '', cnpj: row.empresaCnpj ?? '',
      endereco: row.empresaEndereco ?? '', cidade: row.empresaCidade ?? '', cep: row.empresaCep ?? '',
      telefone: row.empresaTelefone ?? '', email: row.empresaEmail ?? '',
    },
    rodapeTexto: row.rodapeTexto ?? '',
  };
}

// Adiciona logoPath absoluto (validado) pro renderer de PDF — só em disco.
export async function papelResolvido(): Promise<PapelTimbradoResolvido> {
  const p = await getPapel();
  let logoPath: string | null = null;
  if (p.mostrarLogo && p.logoUrl?.startsWith('/uploads/')) {
    const fp = path.join(DISK_DIR, p.logoUrl.replace('/uploads/', ''));
    if (fs.existsSync(fp) && /\.(png|jpe?g)$/i.test(fp)) logoPath = fp;
  }
  return { ...p, logoPath };
}

// Persiste o objeto PapelTimbrado de volta nas colunas singleton (upsert id=1).
export async function savePapel(p: PapelTimbrado): Promise<void> {
  const row = {
    logoUrl: p.logoUrl ?? null,
    mostrarLogo: !!p.mostrarLogo,
    empresaNome: p.empresa?.nome ?? null,
    empresaRazaoSocial: p.empresa?.razaoSocial ?? null,
    empresaCnpj: p.empresa?.cnpj ?? null,
    empresaEndereco: p.empresa?.endereco ?? null,
    empresaCidade: p.empresa?.cidade ?? null,
    empresaCep: p.empresa?.cep ?? null,
    empresaTelefone: p.empresa?.telefone ?? null,
    empresaEmail: p.empresa?.email ?? null,
    rodapeTexto: p.rodapeTexto ?? null,
    updatedAt: new Date(),
  };
  const [existing] = await db.select().from(papelTimbrado).limit(1);
  if (existing) {
    const { eq } = await import('drizzle-orm');
    await db.update(papelTimbrado).set(row).where(eq(papelTimbrado.id, existing.id));
  } else {
    await db.insert(papelTimbrado).values(row);
  }
}
