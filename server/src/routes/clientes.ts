import { Router } from 'express';
import { z } from 'zod';
import { eq, desc } from 'drizzle-orm';
import { db } from '../db/index.js';
import { clientes } from '../db/schema.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const clienteSchema = z.object({
  nome: z.string().min(1),
  tipo: z.enum(['pf', 'pj']).default('pf'),
  documento: z.string().optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal('')),
  telefone: z.string().optional().nullable(),
  endereco: z.string().optional().nullable(),
  cidade: z.string().optional().nullable(),
  uf: z.string().length(2).optional().nullable().or(z.literal('')),
  cep: z.string().optional().nullable(),
  papel: z.enum(['cliente', 'fornecedor', 'ambos']).default('cliente'),
  observacoes: z.string().optional().nullable(),
});

router.get('/', async (req, res) => {
  const papel = req.query.papel as string | undefined;
  const lista = papel
    ? await db.select().from(clientes).where(eq(clientes.papel, papel)).orderBy(desc(clientes.createdAt))
    : await db.select().from(clientes).orderBy(desc(clientes.createdAt));
  res.json(lista);
});

router.get('/:id', async (req, res) => {
  const [c] = await db.select().from(clientes).where(eq(clientes.id, Number(req.params.id))).limit(1);
  if (!c) return res.status(404).json({ error: 'Cliente não encontrado' });
  res.json(c);
});

router.post('/', async (req, res) => {
  const parsed = clienteSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [novo] = await db.insert(clientes).values(parsed.data).returning();
  res.status(201).json(novo);
});

router.put('/:id', async (req, res) => {
  const parsed = clienteSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const [atualizado] = await db
    .update(clientes)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(clientes.id, Number(req.params.id)))
    .returning();
  if (!atualizado) return res.status(404).json({ error: 'Cliente não encontrado' });
  res.json(atualizado);
});

router.delete('/:id', async (req, res) => {
  await db.delete(clientes).where(eq(clientes.id, Number(req.params.id)));
  res.json({ ok: true });
});

export default router;
