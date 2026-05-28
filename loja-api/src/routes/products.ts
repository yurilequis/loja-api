// src/routes/products.ts
//
// CRUD DE PRODUTOS com filtros, paginação e soft delete
//
// GET    /products           → lista (público) com filtros
// GET    /products/:id       → busca por ID (público)
// POST   /products           → cria (ADMIN)
// PATCH  /products/:id       → atualiza (ADMIN)
// DELETE /products/:id       → soft delete (ADMIN)

import { Router } from 'express'
import type { Request, Response } from 'express'
import { prisma } from '../lib/prisma.js'
import { authenticate } from '../middlewares/authenticate.js'
import { authorize } from '../middlewares/authorize.js'
import {
  createProductSchema,
  updateProductSchema,
  listProductQuerySchema,
} from '../schemas/product.schemas.js'

const router = Router()

// ─────────────────────────────────────────────
// GET /products — Lista com filtros e paginação
// ─────────────────────────────────────────────
router.get('/', async (req: Request, res: Response) => {
  const parsed = listProductQuerySchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(422).json({
      error: 'Parâmetros inválidos',
      details: parsed.error.flatten().fieldErrors,
    })
    return
  }

  const { page, limit, search, categoryId, minPrice, maxPrice } = parsed.data

  // Montamos o objeto where dinamicamente com filtros opcionais
  const where = {
    deletedAt: null,
    ...(search && { name: { contains: search } }),
    ...(categoryId && { categoryId }),
    ...(minPrice !== undefined || maxPrice !== undefined
      ? {
          price: {
            ...(minPrice !== undefined && { gte: minPrice }), // >= minPrice
            ...(maxPrice !== undefined && { lte: maxPrice }), // <= maxPrice
          },
        }
      : {}),
  }

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: { name: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        // Inclui dados da categoria junto com o produto
        category: {
          select: { id: true, name: true },
        },
      },
    }),
    prisma.product.count({ where }),
  ])

  res.json({
    data: products,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  })
})

// ─────────────────────────────────────────────
// GET /products/:id
// ─────────────────────────────────────────────
router.get('/:id', async (req: Request, res: Response) => {
  const product = await prisma.product.findFirst({
    where: { id: req.params.id, deletedAt: null },
    include: {
      category: { select: { id: true, name: true, description: true } },
    },
  })

  if (!product) {
    res.status(404).json({ error: 'Produto não encontrado.' })
    return
  }

  res.json({ product })
})

// ─────────────────────────────────────────────
// POST /products — Cria (só ADMIN)
// ─────────────────────────────────────────────
router.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  async (req: Request, res: Response) => {
    const parsed = createProductSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(422).json({
        error: 'Dados inválidos',
        details: parsed.error.flatten().fieldErrors,
      })
      return
    }

    // Verifica se a categoria existe e está ativa
    const category = await prisma.category.findFirst({
      where: { id: parsed.data.categoryId, deletedAt: null },
    })

    if (!category) {
      res.status(404).json({ error: 'Categoria não encontrada.' })
      return
    }

    const product = await prisma.product.create({
      data: parsed.data,
      include: { category: { select: { id: true, name: true } } },
    })

    res.status(201).json({ product })
  },
)

// ─────────────────────────────────────────────
// PATCH /products/:id — Atualiza (só ADMIN)
// ─────────────────────────────────────────────
router.patch(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  async (req: Request, res: Response) => {
    const parsed = updateProductSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(422).json({
        error: 'Dados inválidos',
        details: parsed.error.flatten().fieldErrors,
      })
      return
    }

    const product = await prisma.product.findFirst({
      where: { id: req.params.id, deletedAt: null },
    })

    if (!product) {
      res.status(404).json({ error: 'Produto não encontrado.' })
      return
    }

    // Se estiver mudando de categoria, verifica se a nova existe
    if (parsed.data.categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: parsed.data.categoryId, deletedAt: null },
      })
      if (!category) {
        res.status(404).json({ error: 'Categoria não encontrada.' })
        return
      }
    }

    const updated = await prisma.product.update({
      where: { id: req.params.id },
      data: parsed.data,
      include: { category: { select: { id: true, name: true } } },
    })

    res.json({ product: updated })
  },
)

// ─────────────────────────────────────────────
// DELETE /products/:id — Soft delete (só ADMIN)
// ─────────────────────────────────────────────
router.delete(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  async (req: Request, res: Response) => {
    const product = await prisma.product.findFirst({
      where: { id: req.params.id, deletedAt: null },
    })

    if (!product) {
      res.status(404).json({ error: 'Produto não encontrado.' })
      return
    }

    await prisma.product.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date() },
    })

    res.status(204).send()
  },
)

export default router
