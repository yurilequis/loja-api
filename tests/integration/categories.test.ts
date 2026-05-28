import { describe, it, expect } from 'vitest'
import request from 'supertest'
import { createApp } from '../../src/app.js'

const app = createApp()

async function getToken(role: 'USER' | 'ADMIN' = 'USER') {
  const email = `${role.toLowerCase()}-${Date.now()}@teste.com`
  const res = await request(app).post('/auth/register').send({
    name: `${role} Teste`,
    email,
    password: '123456',
  })
  const token = res.body.token

  if (role === 'ADMIN') {
    const { prisma } = await import('../../src/lib/prisma.js')
    await prisma.user.update({ where: { email }, data: { role: 'ADMIN' } })
    const loginRes = await request(app).post('/auth/login').send({ email, password: '123456' })
    return loginRes.body.token
  }
  return token
}

describe('GET /categories', () => {
  it('deve listar categorias (rota pública)', async () => {
    const res = await request(app).get('/categories')
    expect(res.status).toBe(200)
    expect(res.body.data).toBeDefined()
    expect(res.body.pagination).toBeDefined()
  })

  it('deve paginar resultados', async () => {
    const adminToken = await getToken('ADMIN')
    for (let i = 1; i <= 3; i++) {
      await request(app)
        .post('/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `Categoria ${i}` })
    }
    const res = await request(app).get('/categories?page=1&limit=2')
    expect(res.status).toBe(200)
    expect(res.body.data).toHaveLength(2)
    expect(res.body.pagination.total).toBe(3)
    expect(res.body.pagination.totalPages).toBe(2)
  })

  it('deve filtrar por busca (case-sensitive no SQLite)', async () => {
    const adminToken = await getToken('ADMIN')
    await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Eletrônicos' })
    await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Roupas' })

    // Usa o nome exato (SQLite com libsql é case-sensitive)
    const res = await request(app).get('/categories?search=Eletrônicos')
    expect(res.status).toBe(200)
    expect(res.body.data.length).toBeGreaterThanOrEqual(1)
    expect(res.body.data[0].name).toBe('Eletrônicos')
  })
})

describe('POST /categories', () => {
  it('deve criar categoria (ADMIN)', async () => {
    const adminToken = await getToken('ADMIN')
    const res = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Livros', description: 'Livros físicos e digitais' })

    expect(res.status).toBe(201)
    expect(res.body.category.name).toBe('Livros')
  })

  it('deve recusar criação por USER normal (403)', async () => {
    const userToken = await getToken('USER')
    const res = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Tentativa' })
    expect(res.status).toBe(403)
  })

  it('deve recusar sem autenticação (401)', async () => {
    const res = await request(app).post('/categories').send({ name: 'Sem token' })
    expect(res.status).toBe(401)
  })

  it('deve recusar nome duplicado (409)', async () => {
    const adminToken = await getToken('ADMIN')
    await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Duplicada' })

    const res = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Duplicada' })
    expect(res.status).toBe(409)
  })
})

describe('DELETE /categories/:id (soft delete)', () => {
  it('deve fazer soft delete e não aparecer na listagem', async () => {
    const adminToken = await getToken('ADMIN')

    const createRes = await request(app)
      .post('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Para Deletar' })
    const id = createRes.body.category.id

    const deleteRes = await request(app)
      .delete(`/categories/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
    expect(deleteRes.status).toBe(204)

    // Não aparece mais na listagem
    const listRes = await request(app).get('/categories')
    const names = listRes.body.data.map((c: { name: string }) => c.name)
    expect(names).not.toContain('Para Deletar')

    // Mas existe no banco (soft delete)
    const { prisma } = await import('../../src/lib/prisma.js')
    const deleted = await prisma.category.findUnique({ where: { id } })
    expect(deleted).not.toBeNull()
    expect(deleted!.deletedAt).not.toBeNull()
  })
})
