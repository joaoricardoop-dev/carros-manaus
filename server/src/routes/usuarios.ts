import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { eq, desc } from 'drizzle-orm';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

const userSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6).optional(),
  role: z.enum(['admin', 'vendedor']).default('vendedor'),
});

router.get('/', async (_req, res) => {
  const lista = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role, createdAt: users.createdAt })
    .from(users)
    .orderBy(desc(users.createdAt));
  res.json(lista);
});

router.post('/', async (req, res) => {
  const parsed = userSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  if (!parsed.data.password) return res.status(400).json({ error: 'Senha obrigatória' });

  const existing = await db.select().from(users).where(eq(users.email, parsed.data.email)).limit(1);
  if (existing.length > 0) return res.status(409).json({ error: 'E-mail já cadastrado' });

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const [novo] = await db
    .insert(users)
    .values({ name: parsed.data.name, email: parsed.data.email, role: parsed.data.role, passwordHash })
    .returning({ id: users.id, name: users.name, email: users.email, role: users.role });

  res.status(201).json(novo);
});

router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const parsed = userSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const update: Record<string, unknown> = {};
  if (parsed.data.name) update.name = parsed.data.name;
  if (parsed.data.email) update.email = parsed.data.email;
  if (parsed.data.role) update.role = parsed.data.role;
  if (parsed.data.password) update.passwordHash = await bcrypt.hash(parsed.data.password, 10);

  const [atualizado] = await db
    .update(users)
    .set(update)
    .where(eq(users.id, id))
    .returning({ id: users.id, name: users.name, email: users.email, role: users.role });

  if (!atualizado) return res.status(404).json({ error: 'Usuário não encontrado' });
  res.json(atualizado);
});

router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.auth!.userId) return res.status(400).json({ error: 'Não é possível excluir você mesmo' });

  const adminCount = await db.select({ id: users.id }).from(users).where(eq(users.role, 'admin'));
  const target = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (target[0]?.role === 'admin' && adminCount.length <= 1) {
    return res.status(400).json({ error: 'Não é possível excluir o último administrador' });
  }

  await db.delete(users).where(eq(users.id, id));
  res.json({ ok: true });
});

export default router;
