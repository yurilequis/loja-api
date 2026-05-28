// tests/integration/auth.test.ts
//
// TESTES DE INTEGRAÇÃO — rotas de autenticação
//
// Testes de integração testam vários componentes juntos.
// Aqui testamos as rotas HTTP reais, passando pelo Express + Prisma + banco.
//
// Usamos supertest para fazer requisições HTTP sem iniciar um servidor real.

import { describe, it, expect } from 'vitest'
import request from 'supertest'
import { createApp } from '../../src/app.js'

// createApp() cria uma instância fresca do Express para cada suite
const app = createApp()

describe('POST /auth/register', () => {
  it('deve registrar um novo usuário com sucesso', async () => {
    // request(app) cria um cliente HTTP de teste
    // .post('/auth/register') faz uma requisição POST
    // .send({...}) envia o corpo JSON
    const res = await request(app).post('/auth/register').send({
      name: 'João Teste',
      email: 'joao@teste.com',
      password: '123456',
    })

    // Verificamos o status HTTP
    expect(res.status).toBe(201)

    // Verificamos a estrutura da resposta
    expect(res.body.user).toBeDefined()
    expect(res.body.token).toBeDefined()

    // A senha NUNCA deve aparecer na resposta
    expect(res.body.user.password).toBeUndefined()

    // Verifica os campos retornados
    expect(res.body.user.email).toBe('joao@teste.com')
    expect(res.body.user.role).toBe('USER') // papel padrão
  })

  it('deve falhar ao registrar com email duplicado', async () => {
    const userData = {
      name: 'Maria',
      email: 'maria@teste.com',
      password: '123456',
    }

    // Primeiro registro — deve funcionar
    await request(app).post('/auth/register').send(userData)

    // Segundo registro com mesmo email — deve falhar
    const res = await request(app).post('/auth/register').send(userData)

    expect(res.status).toBe(409)
    expect(res.body.error).toContain('já cadastrado')
  })

  it('deve falhar com senha muito curta', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'Carlos',
      email: 'carlos@teste.com',
      password: '123', // Menos de 6 caracteres
    })

    expect(res.status).toBe(422)
    expect(res.body.details.password).toBeDefined()
  })

  it('deve falhar com email inválido', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'Ana',
      email: 'email-invalido',
      password: '123456',
    })

    expect(res.status).toBe(422)
  })
})

describe('POST /auth/login', () => {
  // Helper para criar usuário de teste
  async function createUser(email = 'user@teste.com', password = '123456') {
    await request(app).post('/auth/register').send({
      name: 'Usuário Teste',
      email,
      password,
    })
  }

  it('deve fazer login com credenciais corretas', async () => {
    await createUser('login@teste.com', 'senha123')

    const res = await request(app).post('/auth/login').send({
      email: 'login@teste.com',
      password: 'senha123',
    })

    expect(res.status).toBe(200)
    expect(res.body.token).toBeDefined()
    expect(res.body.user.email).toBe('login@teste.com')
    expect(res.body.user.password).toBeUndefined()
  })

  it('deve falhar com senha incorreta', async () => {
    await createUser('wrongpass@teste.com', 'correta123')

    const res = await request(app).post('/auth/login').send({
      email: 'wrongpass@teste.com',
      password: 'errada123',
    })

    // 401 Unauthorized
    expect(res.status).toBe(401)
    // A mensagem é genérica (não revela se o email existe)
    expect(res.body.error).toContain('inválidos')
  })

  it('deve falhar com email não cadastrado', async () => {
    const res = await request(app).post('/auth/login').send({
      email: 'naoexiste@teste.com',
      password: '123456',
    })

    expect(res.status).toBe(401)
  })
})

describe('GET /auth/me', () => {
  it('deve retornar dados do usuário autenticado', async () => {
    // 1. Cria e loga
    const registerRes = await request(app).post('/auth/register').send({
      name: 'Self User',
      email: 'me@teste.com',
      password: '123456',
    })
    const token = registerRes.body.token

    // 2. Faz a requisição com o token
    const res = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`) // Envia o token no header

    expect(res.status).toBe(200)
    expect(res.body.user.email).toBe('me@teste.com')
    expect(res.body.user.password).toBeUndefined()
  })

  it('deve retornar 401 sem token', async () => {
    const res = await request(app).get('/auth/me')
    // Sem token → 401
    expect(res.status).toBe(401)
  })

  it('deve retornar 401 com token inválido', async () => {
    const res = await request(app)
      .get('/auth/me')
      .set('Authorization', 'Bearer token.invalido.aqui')

    expect(res.status).toBe(401)
  })
})
