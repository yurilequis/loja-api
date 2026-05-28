import { describe, it, expect } from 'vitest'
import request from 'supertest'
import { createApp } from '../../src/app.js'
import { prisma } from '../../src/lib/prisma.js'

const app = createApp()

async function createUserAndToken(email: string, role: 'USER' | 'ADMIN' = 'USER') {
  const res = await request(app).post('/auth/register').send({
    name: 'Test', email, password: '123456',
  })
  if (role === 'ADMIN') {
    await prisma.user.update({ where: { email }, data: { role: 'ADMIN' } })
    const login = await request(app).post('/auth/login').send({ email, password: '123456' })
    return { token: login.body.token, id: res.body.user.id }
  }
  return { token: res.body.token, id: res.body.user.id }
}

describe('GET /users', () => {
  it('ADMIN lista todos os usuários', async () => {
    const { token } = await createUserAndToken(`adm-${Date.now()}@t.com`, 'ADMIN')
    await createUserAndToken(`usr-${Date.now()}@t.com`, 'USER')

    const res = await request(app).get('/users').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.total).toBeGreaterThanOrEqual(2)
  })

  it('USER não pode listar todos (403)', async () => {
    const { token } = await createUserAndToken(`usr2-${Date.now()}@t.com`, 'USER')
    const res = await request(app).get('/users').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(403)
  })
})

describe('GET /users/:id', () => {
  it('usuário vê o próprio perfil', async () => {
    const { token, id } = await createUserAndToken(`self-${Date.now()}@t.com`, 'USER')
    const res = await request(app).get(`/users/${id}`).set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(200)
    expect(res.body.user.id).toBe(id)
  })

  it('usuário não vê perfil de outro (403)', async () => {
    const { token } = await createUserAndToken(`a-${Date.now()}@t.com`, 'USER')
    const { id: otherId } = await createUserAndToken(`b-${Date.now()}@t.com`, 'USER')
    const res = await request(app).get(`/users/${otherId}`).set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(403)
  })

  it('retorna 404 para usuário inexistente (ADMIN)', async () => {
    const { token } = await createUserAndToken(`adm404-${Date.now()}@t.com`, 'ADMIN')
    const res = await request(app).get('/users/id-inexistente').set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(404)
  })
})

describe('PATCH /users/:id', () => {
  it('usuário atualiza o próprio nome', async () => {
    const { token, id } = await createUserAndToken(`patch-${Date.now()}@t.com`, 'USER')
    const res = await request(app)
      .patch(`/users/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Nome Novo' })
    expect(res.status).toBe(200)
    expect(res.body.user.name).toBe('Nome Novo')
  })

  it('usuário não pode mudar o próprio role (403)', async () => {
    const { token, id } = await createUserAndToken(`role-${Date.now()}@t.com`, 'USER')
    const res = await request(app)
      .patch(`/users/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ role: 'ADMIN' })
    expect(res.status).toBe(403)
  })

  it('usuário não pode editar perfil de outro (403)', async () => {
    const { token } = await createUserAndToken(`edit1-${Date.now()}@t.com`, 'USER')
    const { id: otherId } = await createUserAndToken(`edit2-${Date.now()}@t.com`, 'USER')
    const res = await request(app)
      .patch(`/users/${otherId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Invasor' })
    expect(res.status).toBe(403)
  })

  it('ADMIN pode alterar role de usuário', async () => {
    const { token: adminToken } = await createUserAndToken(`admrole-${Date.now()}@t.com`, 'ADMIN')
    const { id: userId } = await createUserAndToken(`target-${Date.now()}@t.com`, 'USER')
    const res = await request(app)
      .patch(`/users/${userId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'ADMIN' })
    expect(res.status).toBe(200)
    expect(res.body.user.role).toBe('ADMIN')
  })
})

describe('DELETE /users/:id', () => {
  it('ADMIN pode deletar usuário', async () => {
    const { token: adminToken } = await createUserAndToken(`admdel-${Date.now()}@t.com`, 'ADMIN')
    const { id: userId } = await createUserAndToken(`todel-${Date.now()}@t.com`, 'USER')
    const res = await request(app)
      .delete(`/users/${userId}`)
      .set('Authorization', `Bearer ${adminToken}`)
    expect(res.status).toBe(204)
  })

  it('USER não pode deletar (403)', async () => {
    const { token } = await createUserAndToken(`usrdel-${Date.now()}@t.com`, 'USER')
    const { id: otherId } = await createUserAndToken(`victim-${Date.now()}@t.com`, 'USER')
    const res = await request(app)
      .delete(`/users/${otherId}`)
      .set('Authorization', `Bearer ${token}`)
    expect(res.status).toBe(403)
  })
})
