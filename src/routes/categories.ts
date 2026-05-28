// src/routes/categories.ts
//
// CRUD DE CATEGORIAS com soft delete e paginação
//
// GET    /categories         → lista (público)
// GET    /categories/:id     → busca por ID (público)
// POST   /categories         → cria (ADMIN)
// PATCH  /categories/:id     → atualiza (ADMIN)
// DELETE /categories/:id     → soft delete (ADMIN)

import { Router } from 'express'
import type { Request, Response } from 'express'
import { prisma } from '../lib/prisma.js'
import { authenticate } from '../middlewares/authenticate.js'
import { authorize } from '../middlewares/authorize.js'
import {
  createCategorySchema,
  updateCategorySchema,
  listCategoryQuerySchema,
} from '../schemas/category.schemas.js'

const router = Router()

// ─────────────────────────────────────────────
// GET /categories — Lista com paginação e busca
// ─────────────────────────────────────────────
router.get('/', async (req: Request, res: Response) => {
  // Valida query params (?page=1&limit=10&search=...)
  const parsed = listCategoryQuerySchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(422).json({
      error: 'Parâmetros inválidos',
      details: parsed.error.flatten().fieldErrors,
    })
    return
  }

  const { page, limit, search } = parsed.data

  // Filtros: só categorias ativas (deletedAt é null) + busca por nome
  const where = {
    deletedAt: null,               // Soft delete: ignora registros deletados
    ...(search && {
      name: {
        contains: search,          // SQLite: busca case-insensitive por padrão
      },
    }),
  }

  // Executa duas queries em paralelo (mais eficiente que sequencial)
  // Promise.all([p1, p2]) espera as duas terminarem
  const [categories, total] = await Promise.all([
    prisma.category.findMany({
      where,
      orderBy: { name: 'asc' },
      // Paginação: skip = (página - 1) * limite
      // Página 1: skip=0, take=10 → itens 1-10
      // Página 2: skip=10, take=10 → itens 11-20
      skip: (page - 1) * limit,
      take: limit,
      include: {
        // Conta produtos ativos desta categoria
        _count: {
          select: {
            products: { where: { deletedAt: null } },
          },
        },
      },
    }),
    prisma.category.count({ where }),
  ])

  res.json({
    data: categories,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  })
})

// ─────────────────────────────────────────────
// GET /categories/:id
// ─────────────────────────────────────────────
router.get('/:id', async (req: Request, res: Response) => {
  const category = await prisma.category.findFirst({
    where: { id: req.params.id, deletedAt: null },
    include: {
      // Inclui os produtos desta categoria (sem os deletados)
      products: {
        where: { deletedAt: null },
        select: {
          id: true,
          name: true,
          price: true,
          stock: true,
        },
        orderBy: { name: 'asc' },
      },
    },
  })

  if (!category) {
    res.status(404).json({ error: 'Categoria não encontrada.' })
    return
  }

  res.json({ category })
})

// ─────────────────────────────────────────────
// POST /categories — Cria (só ADMIN)
// ─────────────────────────────────────────────
router.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  async (req: Request, res: Response) => {
    const parsed = createCategorySchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(422).json({
        error: 'Dados inválidos',
        details: parsed.error.flatten().fieldErrors,
      })
      return
    }

    // Verifica se já existe uma categoria com este nome (mesmo deletadas)
    const exists = await prisma.category.findUnique({
      where: { name: parsed.data.name },
    })
    if (exists) {
      res.status(409).json({ error: 'Já existe uma categoria com este nome.' })
      return
    }

    const category = await prisma.category.create({ data: parsed.data })
    res.status(201).json({ category })
  },
)

// ─────────────────────────────────────────────
// PATCH /categories/:id — Atualiza (só ADMIN)
// ─────────────────────────────────────────────
router.patch(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  async (req: Request, res: Response) => {
    const parsed = updateCategorySchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(422).json({
        error: 'Dados inválidos',
        details: parsed.error.flatten().fieldErrors,
      })
      return
    }

    const category = await prisma.category.findFirst({
      where: { id: req.params.id, deletedAt: null },
    })

    if (!category) {
      res.status(404).json({ error: 'Categoria não encontrada.' })
      return
    }

    // Verifica conflito de nome (se estiver mudando o nome)
    if (parsed.data.name && parsed.data.name !== category.name) {
      const nameConflict = await prisma.category.findUnique({
        where: { name: parsed.data.name },
      })
      if (nameConflict) {
        res.status(409).json({ error: 'Já existe uma categoria com este nome.' })
        return
      }
    }

    const updated = await prisma.category.update({
      where: { id: req.params.id },
      data: parsed.data,
    })

    res.json({ category: updated })
  },
)

// ─────────────────────────────────────────────
// DELETE /categories/:id — Soft delete (só ADMIN)
// ─────────────────────────────────────────────
router.delete(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  async (req: Request, res: Response) => {
    const category = await prisma.category.findFirst({
      where: { id: req.params.id, deletedAt: null },
    })

    if (!category) {
      res.status(404).json({ error: 'Categoria não encontrada.' })
      return
    }

    // SOFT DELETE: não apagamos o registro, apenas marcamos a data de exclusão
    // Isso preserva o histórico e as referências em outros registros
    await prisma.category.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date() },
    })

    res.status(204).send()
  },
)

export default router
