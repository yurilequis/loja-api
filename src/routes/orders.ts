// src/routes/orders.ts
//
// ROTAS DE PEDIDOS
// Exemplo de rota com relacionamento (include) e controle de propriedade
//
// GET    /orders                → lista pedidos do usuário (ou todos se ADMIN)
// GET    /orders/:id            → busca pedido por ID (dono ou ADMIN)
// POST   /orders                → cria pedido (usuário autenticado)
// PATCH  /orders/:id/status     → atualiza status (só ADMIN)
// DELETE /orders/:id            → cancela pedido (dono, se PENDING)

import { Router } from 'express'
import type { Request, Response } from 'express'
import { prisma } from '../lib/prisma.js'
import { authenticate } from '../middlewares/authenticate.js'
import { authorize } from '../middlewares/authorize.js'
import {
  createOrderSchema,
  updateOrderStatusSchema,
  listOrderQuerySchema,
} from '../schemas/order.schemas.js'

const router = Router()

// Todos os endpoints de pedido exigem autenticação
router.use(authenticate)

// ─────────────────────────────────────────────
// GET /orders — Lista pedidos
// ─────────────────────────────────────────────
router.get('/', async (req: Request, res: Response) => {
  const parsed = listOrderQuerySchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(422).json({
      error: 'Parâmetros inválidos',
      details: parsed.error.flatten().fieldErrors,
    })
    return
  }

  const { page, limit, status } = parsed.data
  const isAdmin = req.user!.role === 'ADMIN'

  // ADMIN vê todos os pedidos; USER vê apenas os seus
  const where = {
    ...(isAdmin ? {} : { userId: req.user!.sub }),
    ...(status && { status }),
  }

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        // Inclui dados do usuário (ADMIN vê isso)
        user: { select: { id: true, name: true, email: true } },
        // Inclui os itens do pedido
        items: {
          include: {
            product: { select: { id: true, name: true, price: true } },
          },
        },
      },
    }),
    prisma.order.count({ where }),
  ])

  res.json({
    data: orders,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  })
})

// ─────────────────────────────────────────────
// GET /orders/:id
// ─────────────────────────────────────────────
router.get('/:id', async (req: Request, res: Response) => {
  const order = await prisma.order.findUnique({
    where: { id: req.params.id },
    include: {
      user: { select: { id: true, name: true, email: true } },
      items: {
        include: {
          product: {
            select: { id: true, name: true, price: true },
          },
        },
      },
    },
  })

  if (!order) {
    res.status(404).json({ error: 'Pedido não encontrado.' })
    return
  }

  // Controle de propriedade: usuário só vê os próprios pedidos
  if (req.user!.role !== 'ADMIN' && order.userId !== req.user!.sub) {
    res.status(403).json({ error: 'Acesso negado a este pedido.' })
    return
  }

  res.json({ order })
})

// ─────────────────────────────────────────────
// POST /orders — Cria pedido
// ─────────────────────────────────────────────
router.post('/', async (req: Request, res: Response) => {
  const parsed = createOrderSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(422).json({
      error: 'Dados inválidos',
      details: parsed.error.flatten().fieldErrors,
    })
    return
  }

  const { items } = parsed.data

  // Busca todos os produtos de uma vez (evita N queries)
  const productIds = items.map((i) => i.productId)
  const products = await prisma.product.findMany({
    where: {
      id: { in: productIds },
      deletedAt: null,
    },
  })

  // Verifica se todos os produtos foram encontrados
  if (products.length !== productIds.length) {
    const foundIds = products.map((p) => p.id)
    const missing = productIds.filter((id) => !foundIds.includes(id))
    res.status(404).json({
      error: 'Produto(s) não encontrado(s).',
      missing,
    })
    return
  }

  // Verifica estoque de cada produto
  for (const item of items) {
    const product = products.find((p) => p.id === item.productId)!
    if (product.stock < item.quantity) {
      res.status(422).json({
        error: `Estoque insuficiente para "${product.name}". Disponível: ${product.stock}`,
      })
      return
    }
  }

  // Calcula o total do pedido
  const total = items.reduce((sum, item) => {
    const product = products.find((p) => p.id === item.productId)!
    return sum + product.price * item.quantity
  }, 0)

  // Cria o pedido E os itens em uma única transação
  // Transação = tudo ou nada. Se algo falhar, nada é salvo.
  const order = await prisma.$transaction(async (tx) => {
    // Cria o pedido
    const newOrder = await tx.order.create({
      data: {
        userId: req.user!.sub,
        total,
        items: {
          create: items.map((item) => {
            const product = products.find((p) => p.id === item.productId)!
            return {
              productId: item.productId,
              quantity: item.quantity,
              unitPrice: product.price, // Salva o preço atual
            }
          }),
        },
      },
      include: {
        items: {
          include: {
            product: { select: { id: true, name: true } },
          },
        },
      },
    })

    // Atualiza o estoque de cada produto
    for (const item of items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { decrement: item.quantity } }, // decrement = subtract
      })
    }

    return newOrder
  })

  res.status(201).json({ order })
})

// ─────────────────────────────────────────────
// PATCH /orders/:id/status — Atualiza status (só ADMIN)
// ─────────────────────────────────────────────
router.patch(
  '/:id/status',
  authorize('ADMIN'),
  async (req: Request, res: Response) => {
    const parsed = updateOrderStatusSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(422).json({
        error: 'Dados inválidos',
        details: parsed.error.flatten().fieldErrors,
      })
      return
    }

    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
    })

    if (!order) {
      res.status(404).json({ error: 'Pedido não encontrado.' })
      return
    }

    const updated = await prisma.order.update({
      where: { id: req.params.id },
      data: { status: parsed.data.status },
    })

    res.json({ order: updated })
  },
)

// ─────────────────────────────────────────────
// DELETE /orders/:id — Cancela pedido (só o dono, se PENDING)
// ─────────────────────────────────────────────
router.delete('/:id', async (req: Request, res: Response) => {
  const order = await prisma.order.findUnique({
    where: { id: req.params.id },
    include: { items: true },
  })

  if (!order) {
    res.status(404).json({ error: 'Pedido não encontrado.' })
    return
  }

  // Controle de propriedade: só o dono cancela
  if (req.user!.role !== 'ADMIN' && order.userId !== req.user!.sub) {
    res.status(403).json({ error: 'Você não pode cancelar o pedido de outro usuário.' })
    return
  }

  // Só pode cancelar pedidos pendentes
  if (order.status !== 'PENDING') {
    res.status(422).json({
      error: `Não é possível cancelar um pedido com status "${order.status}".`,
    })
    return
  }

  // Cancela E devolve o estoque na mesma transação
  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: order.id },
      data: { status: 'CANCELLED' },
    })

    // Devolve estoque
    for (const item of order.items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      })
    }
  })

  res.status(204).send()
})

export default router
