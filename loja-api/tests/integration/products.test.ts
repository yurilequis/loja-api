import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import { createApp } from '../../src/app.js'
import { prisma } from '../../src/lib/prisma.js'

const app = createApp()

async function createUserAndToken(email: string, role: 'USER' | 'ADMIN' = 'USER') {
  const res = await request(app).post('/auth/register').send({
    name: 'Test User', email, password: '123456',
  })
  if (role === 'ADMIN') {
    await prisma.user.update({ where: { email }, data: { role: 'ADMIN' } })
    const login = await request(app).post('/auth/login').send({ email, password: '123456' })
    return login.body.token
  }
  return res.body.token
}

let categoryId: string
let adminToken: string

beforeEach(async () => {
  adminToken = await createUserAndToken(`adm-${Date.now()}@t.com`, 'ADMIN')
  const catRes = await request(app)
    .post('/categories')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: `Cat-${Date.now()}` })
  categoryId = catRes.body.category.id
})

describe('GET /products', () => {
  it('deve listar produtos (rota pública)', async () => {
    const res = await request(app).get('/products')
    expect(res.status).toBe(200)
    expect(res.body.data).toBeDefined()
    expect(res.body.pagination).toBeDefined()
  })

  it('deve filtrar por categoria', async () => {
    await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Prod A', price: 100, categoryId })
    const res = await request(app).get(`/products?categoryId=${categoryId}`)
    expect(res.status).toBe(200)
    expect(res.body.data.length).toBeGreaterThanOrEqual(1)
  })

  it('deve filtrar por faixa de preço', async () => {
    await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Barato', price: 50, categoryId })
    await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Caro', price: 500, categoryId })

    const res = await request(app).get('/products?minPrice=40&maxPrice=100')
    expect(res.status).toBe(200)
    const names = res.body.data.map((p: {name: string}) => p.name)
    expect(names).toContain('Barato')
    expect(names).not.toContain('Caro')
  })
})

describe('GET /products/:id', () => {
  it('deve retornar produto com categoria', async () => {
    const create = await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Notebook', price: 3000, stock: 5, categoryId })
    const res = await request(app).get(`/products/${create.body.product.id}`)
    expect(res.status).toBe(200)
    expect(res.body.product.category).toBeDefined()
  })

  it('deve retornar 404 para produto inexistente', async () => {
    const res = await request(app).get('/products/id-que-nao-existe')
    expect(res.status).toBe(404)
  })
})

describe('POST /products', () => {
  it('deve criar produto (ADMIN)', async () => {
    const res = await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Smartphone', price: 1999.99, stock: 10, categoryId })
    expect(res.status).toBe(201)
    expect(res.body.product.name).toBe('Smartphone')
    expect(res.body.product.category).toBeDefined()
  })

  it('deve recusar preço negativo (422)', async () => {
    const res = await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Inválido', price: -50, categoryId })
    expect(res.status).toBe(422)
  })

  it('deve recusar USER (403)', async () => {
    const userToken = await createUserAndToken(`usr-${Date.now()}@t.com`, 'USER')
    const res = await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Tentativa', price: 100, categoryId })
    expect(res.status).toBe(403)
  })

  it('deve retornar erro para categoria inexistente', async () => {
    const res = await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Prod', price: 100, categoryId: 'cat-inexistente-000' })
    // Zod rejeita cuid inválido com 422; cuid válido mas inexistente → 404
    expect([404, 422]).toContain(res.status)
  })
})

describe('PATCH /products/:id', () => {
  it('deve atualizar produto (ADMIN)', async () => {
    const create = await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Velho', price: 100, categoryId })
    
    const res = await request(app)
      .patch(`/products/${create.body.product.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Novo', price: 200 })
    expect(res.status).toBe(200)
    expect(res.body.product.name).toBe('Novo')
    expect(res.body.product.price).toBe(200)
  })
})

describe('DELETE /products/:id (soft delete)', () => {
  it('deve fazer soft delete do produto', async () => {
    const create = await request(app)
      .post('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Para Deletar', price: 100, categoryId })
    const id = create.body.product.id

    const deleteRes = await request(app)
      .delete(`/products/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
    expect(deleteRes.status).toBe(204)

    // Não aparece na listagem
    const getRes = await request(app).get(`/products/${id}`)
    expect(getRes.status).toBe(404)

    // Mas existe no banco
    const deleted = await prisma.product.findUnique({ where: { id } })
    expect(deleted?.deletedAt).not.toBeNull()
  })
})
