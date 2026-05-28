// src/routes/users.ts
//
// ROTAS DE USUÁRIOS (gestão pelo ADMIN)
//
// GET    /users          → lista todos (ADMIN)
// GET    /users/:id      → busca por ID (ADMIN ou dono)
// PATCH  /users/:id      → atualiza (dono ou ADMIN)
// DELETE /users/:id      → apaga (ADMIN)

import { Router } from 'express'
import type { Request, Response } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { hashPassword } from '../lib/auth.js'
import { authenticate } from '../middlewares/authenticate.js'
import { authorize } from '../middlewares/authorize.js'

const router = Router()

// Todos os campos são opcionais no PATCH (atualização parcial)
const updateUserSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  password: z.string().min(6).optional(),
  // role só pode ser alterado por ADMIN (verificamos na rota)
  role: z.enum(['USER', 'ADMIN']).optional(),
})

// ─────────────────────────────────────────────
// GET /users — Lista todos (só ADMIN)
// ─────────────────────────────────────────────
router.get(
  '/',
  authenticate,
  authorize('ADMIN'),
  async (_req: Request, res: Response) => {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        // Conta quantos pedidos o usuário tem
        _count: { select: { orders: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    res.json({ users, total: users.length })
  },
)

// ─────────────────────────────────────────────
// GET /users/:id — Busca por ID
// ─────────────────────────────────────────────
router.get('/:id', authenticate, async (req: Request, res: Response) => {
  const { id } = req.params

  // Controle de propriedade: usuário comum só pode ver o próprio perfil
  // req.user!.role === 'ADMIN' → admin vê qualquer usuário
  // req.user!.sub !== id      → usuário está tentando ver outro
  if (req.user!.role !== 'ADMIN' && req.user!.sub !== id) {
    res.status(403).json({ error: 'Você só pode ver seu próprio perfil.' })
    return
  }

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { orders: true } },
    },
  })

  if (!user) {
    res.status(404).json({ error: 'Usuário não encontrado.' })
    return
  }

  res.json({ user })
})

// ─────────────────────────────────────────────
// PATCH /users/:id — Atualiza usuário
// ─────────────────────────────────────────────
router.patch('/:id', authenticate, async (req: Request, res: Response) => {
  const { id } = req.params

  // Controle de propriedade
  const isOwner = req.user!.sub === id
  const isAdmin = req.user!.role === 'ADMIN'

  if (!isOwner && !isAdmin) {
    res.status(403).json({ error: 'Você só pode editar seu próprio perfil.' })
    return
  }

  const parsed = updateUserSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(422).json({
      error: 'Dados inválidos',
      details: parsed.error.flatten().fieldErrors,
    })
    return
  }

  // Usuário comum não pode alterar o próprio role
  if (parsed.data.role && !isAdmin) {
    res.status(403).json({
      error: 'Apenas administradores podem alterar papéis.',
    })
    return
  }

  // Se houver nova senha, hasheamos antes de salvar
  const updateData: Record<string, unknown> = { ...parsed.data }
  if (parsed.data.password) {
    updateData.password = await hashPassword(parsed.data.password)
  }

  // Verifica se usuário existe antes de atualizar
  const exists = await prisma.user.findUnique({ where: { id } })
  if (!exists) {
    res.status(404).json({ error: 'Usuário não encontrado.' })
    return
  }

  const user = await prisma.user.update({
    where: { id },
    data: updateData,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      updatedAt: true,
    },
  })

  res.json({ user })
})

// ─────────────────────────────────────────────
// DELETE /users/:id — Apaga usuário (só ADMIN)
// ─────────────────────────────────────────────
router.delete(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  async (req: Request, res: Response) => {
    const { id } = req.params

    const exists = await prisma.user.findUnique({ where: { id } })
    if (!exists) {
      res.status(404).json({ error: 'Usuário não encontrado.' })
      return
    }

    await prisma.user.delete({ where: { id } })

    // 204 No Content: sucesso, sem corpo na resposta
    res.status(204).send()
  },
)

export default router
