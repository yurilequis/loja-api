// tests/integration/orders.test.ts
//
// Testes de pedidos: criação, ownership, autorização por papel
import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import { createApp } from '../../src/app.js'
import { prisma } from '../../src/lib/prisma.js'

const app = createApp()

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
async function createUserAndToken(email: string, role: 'USER' | 'ADMIN' = 'USER') {
  const res = await request(app).post('/auth/register').send({
    name: 'Test User',
    email,
    password: '123456',
  })
  const token = res.body.token
  const userId = res.body.user.id

  if (role === 'ADMIN') {
    await prisma.user.update({ where: { email }, data: { role: 'ADMIN' } })
    const loginRes = await request(app).post('/auth/login').send({ email, password: '123456' })
    return { token: loginRes.body.token, userId }
  }
  return { token, userId }
}

// Setup: cria categoria e produto para usar nos testes
let categoryId: string
let productId: string

beforeEach(async () => {
  const { token: adminToken } = await createUserAndToken(`admin-${Date.now()}@t.com`, 'ADMIN')

  const catRes = await request(app)
    .post('/categories')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Test Category' })
  categoryId = catRes.body.category.id

  const prodRes = await request(app)
    .post('/products')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Test Product', price: 100, stock: 50, categoryId })
  productId = prodRes.body.product.id
})

describe('POST /orders', () => {
  it('deve criar pedido e descontar estoque', async () => {
    const { token } = await createUserAndToken(`buyer-${Date.now()}@t.com`)

    const res = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ items: [{ productId, quantity: 3 }] })

    expect(res.status).toBe(201)
    expect(res.body.order.total).toBe(300) // 3 × R$100
    expect(res.body.order.status).toBe('PENDING')

    // Verifica que o estoque foi decrementado
    const product = await prisma.product.findUnique({ where: { id: productId } })
    expect(product!.stock).toBe(47) // 50 - 3
  })

  it('deve rejeitar pedido com estoque insuficiente', async () => {
    const { token } = await createUserAndToken(`nostock-${Date.now()}@t.com`)

    const res = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ items: [{ productId, quantity: 999 }] }) // Mais do que o estoque

    expect(res.status).toBe(422)
    expect(res.body.error).toContain('Estoque insuficiente')
  })

  it('deve rejeitar pedido sem autenticação', async () => {
    const res = await request(app)
      .post('/orders')
      .send({ items: [{ productId, quantity: 1 }] })

    expect(res.status).toBe(401)
  })
})

describe('GET /orders — controle de propriedade', () => {
  it('usuário deve ver apenas os próprios pedidos', async () => {
    const { token: user1Token } = await createUserAndToken(`u1-${Date.now()}@t.com`)
    const { token: user2Token } = await createUserAndToken(`u2-${Date.now()}@t.com`)

    // User1 cria um pedido
    await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ items: [{ productId, quantity: 1 }] })

    // User2 lista seus pedidos — não deve ver o pedido do User1
    const res = await request(app)
      .get('/orders')
      .set('Authorization', `Bearer ${user2Token}`)

    expect(res.status).toBe(200)
    expect(res.body.data).toHaveLength(0)
  })

  it('ADMIN deve ver todos os pedidos', async () => {
    const { token: user1Token } = await createUserAndToken(`ua1-${Date.now()}@t.com`)
    const { token: user2Token } = await createUserAndToken(`ua2-${Date.now()}@t.com`)
    const { token: adminToken } = await createUserAndToken(`admall-${Date.now()}@t.com`, 'ADMIN')

    // Dois usuários criam pedidos
    await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ items: [{ productId, quantity: 1 }] })
    await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ items: [{ productId, quantity: 1 }] })

    // ADMIN vê ambos
    const res = await request(app)
      .get('/orders')
      .set('Authorization', `Bearer ${adminToken}`)

    expect(res.status).toBe(200)
    expect(res.body.pagination.total).toBeGreaterThanOrEqual(2)
  })
})

describe('DELETE /orders/:id — ownership', () => {
  it('usuário NÃO pode cancelar pedido de outro usuário (403)', async () => {
    const { token: owner } = await createUserAndToken(`owner-${Date.now()}@t.com`)
    const { token: other } = await createUserAndToken(`other-${Date.now()}@t.com`)

    // Owner cria pedido
    const createRes = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${owner}`)
      .send({ items: [{ productId, quantity: 1 }] })
    const orderId = createRes.body.order.id

    // Other tenta cancelar
    const deleteRes = await request(app)
      .delete(`/orders/${orderId}`)
      .set('Authorization', `Bearer ${other}`)

    expect(deleteRes.status).toBe(403)
  })

  it('dono pode cancelar pedido PENDING', async () => {
    const { token } = await createUserAndToken(`cancel-${Date.now()}@t.com`)

    const createRes = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ items: [{ productId, quantity: 2 }] })
    const orderId = createRes.body.order.id

    const deleteRes = await request(app)
      .delete(`/orders/${orderId}`)
      .set('Authorization', `Bearer ${token}`)

    expect(deleteRes.status).toBe(204)

    // Verifica que o estoque voltou
    const product = await prisma.product.findUnique({ where: { id: productId } })
    expect(product!.stock).toBe(50)
  })
})

describe('PATCH /orders/:id/status — ADMIN only', () => {
  it('USER não pode alterar status (403)', async () => {
    const { token } = await createUserAndToken(`nochange-${Date.now()}@t.com`)
    const createRes = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ items: [{ productId, quantity: 1 }] })

    const res = await request(app)
      .patch(`/orders/${createRes.body.order.id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'PAID' })

    expect(res.status).toBe(403)
  })

  it('ADMIN pode atualizar status', async () => {
    const { token: userToken } = await createUserAndToken(`status-user-${Date.now()}@t.com`)
    const { token: adminToken } = await createUserAndToken(`status-adm-${Date.now()}@t.com`, 'ADMIN')

    const createRes = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ items: [{ productId, quantity: 1 }] })

    const res = await request(app)
      .patch(`/orders/${createRes.body.order.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'PAID' })

    expect(res.status).toBe(200)
    expect(res.body.order.status).toBe('PAID')
  })
})
