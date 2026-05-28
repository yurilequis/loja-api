// src/routes/auth.ts
//
// ROTAS DE AUTENTICAÇÃO
//
// POST /auth/register → cria conta
// POST /auth/login    → faz login, retorna JWT
// GET  /auth/me       → retorna dados do usuário logado

import { Router } from 'express'
import type { Request, Response } from 'express'
import { prisma } from '../lib/prisma.js'
import { hashPassword, verifyPassword, signToken } from '../lib/auth.js'
import { authenticate } from '../middlewares/authenticate.js'
import { registerSchema, loginSchema } from '../schemas/auth.schemas.js'

// Router é como um "mini-Express" para organizar rotas relacionadas
const router = Router()

// ─────────────────────────────────────────────
// POST /auth/register
// ─────────────────────────────────────────────
router.post('/register', async (req: Request, res: Response) => {
  // 1. VALIDAR os dados de entrada com Zod
  //    safeParse não lança exceção — retorna { success, data, error }
  const parsed = registerSchema.safeParse(req.body)

  if (!parsed.success) {
    // Zod formata os erros de validação de forma legível
    res.status(422).json({
      error: 'Dados inválidos',
      // formatted() transforma em objeto legível: { email: ['Email inválido'] }
      details: parsed.error.flatten().fieldErrors,
    })
    return
  }

  const { name, email, password } = parsed.data

  // 2. VERIFICAR se email já existe
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    res.status(409).json({ error: 'Email já cadastrado.' })
    return
  }

  // 3. HASHEAR a senha (NUNCA salvar texto puro!)
  const hashedPassword = await hashPassword(password)

  // 4. CRIAR o usuário no banco
  const user = await prisma.user.create({
    data: { name, email, password: hashedPassword },
    // select: define quais campos retornar (omitimos a senha!)
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
  })

  // 5. GERAR token JWT para o novo usuário
  const token = signToken({ sub: user.id, email: user.email, role: user.role })

  // 201 Created: recurso foi criado com sucesso
  res.status(201).json({ user, token })
})

// ─────────────────────────────────────────────
// POST /auth/login
// ─────────────────────────────────────────────
router.post('/login', async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body)

  if (!parsed.success) {
    res.status(422).json({
      error: 'Dados inválidos',
      details: parsed.error.flatten().fieldErrors,
    })
    return
  }

  const { email, password } = parsed.data

  // Busca o usuário com todos os campos (precisamos da senha para comparar)
  const user = await prisma.user.findUnique({ where: { email } })

  // IMPORTANTE: A mensagem de erro é genérica propositalmente!
  // Se dissermos "email não encontrado", um atacante sabe que o email não existe.
  // Dizemos "credenciais inválidas" para os dois casos (email errado ou senha errada).
  if (!user) {
    res.status(401).json({ error: 'Email ou senha inválidos.' })
    return
  }

  const passwordMatch = await verifyPassword(password, user.password)
  if (!passwordMatch) {
    res.status(401).json({ error: 'Email ou senha inválidos.' })
    return
  }

  const token = signToken({ sub: user.id, email: user.email, role: user.role })

  // 200 OK: login bem-sucedido
  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    token,
  })
})

// ─────────────────────────────────────────────
// GET /auth/me
// ─────────────────────────────────────────────
// authenticate é o middleware — verifica o token antes de entrar na função
router.get('/me', authenticate, async (req: Request, res: Response) => {
  // req.user foi preenchido pelo middleware authenticate
  const user = await prisma.user.findUnique({
    where: { id: req.user!.sub },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
  })

  if (!user) {
    res.status(404).json({ error: 'Usuário não encontrado.' })
    return
  }

  res.json({ user })
})

export default router
