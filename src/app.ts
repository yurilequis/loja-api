// src/app.ts
//
// FÁBRICA DO APP EXPRESS
//
// Por que exportar uma função createApp() em vez do app diretamente?
//
//   Em testes, precisamos criar uma nova instância do app para cada suíte.
//   Se exportássemos o app diretamente, todos os testes compartilhariam
//   a mesma instância, causando conflitos.
//
//   Com createApp(), cada teste chama a função e obtém uma instância limpa.
//
// Separar app.ts de server.ts também permite:
//   - Testar o app sem iniciar o servidor (sem abrir porta)
//   - Importar em diferentes contextos

import express from 'express'
import type { Request, Response, NextFunction } from 'express'
import swaggerUi from 'swagger-ui-express'
import YAML from 'yamljs'
import { fileURLToPath } from 'url'
import { join, dirname } from 'path'

// Importa as rotas
import authRouter from './routes/auth.js'
import usersRouter from './routes/users.js'
import categoriesRouter from './routes/categories.js'
import productsRouter from './routes/products.js'
import ordersRouter from './routes/orders.js'

// Resolve o caminho do arquivo YAML de forma compatível com ES Modules
// Em ES Modules não existe __dirname, usamos fileURLToPath + dirname
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const swaggerDocument = YAML.load(join(__dirname, '../docs/openapi.yaml'))

export function createApp() {
  const app = express()

  // ─────────────────────────────────────────────
  // MIDDLEWARES GLOBAIS
  // ─────────────────────────────────────────────

  // Permite receber e enviar JSON no corpo das requisições
  // Sem isso, req.body seria undefined
  app.use(express.json())

  // Permite receber dados de formulários HTML (form-urlencoded)
  app.use(express.urlencoded({ extended: true }))

  // ─────────────────────────────────────────────
  // DOCUMENTAÇÃO SWAGGER
  // ─────────────────────────────────────────────
  // Disponível em http://localhost:3000/docs
  // Interface interativa para explorar e testar a API
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, {
    customSiteTitle: 'Loja Virtual API - Docs',
  }))

  // ─────────────────────────────────────────────
  // ROTA DE HEALTH CHECK
  // ─────────────────────────────────────────────
  // Útil para monitoramento: "a API está no ar?"
  app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() })
  })

  // ─────────────────────────────────────────────
  // ROTAS DA API
  // ─────────────────────────────────────────────
  // Cada router é "montado" em um prefixo
  // Todas as rotas do authRouter ficam em /auth/*
  app.use('/auth', authRouter)
  app.use('/users', usersRouter)
  app.use('/categories', categoriesRouter)
  app.use('/products', productsRouter)
  app.use('/orders', ordersRouter)

  // ─────────────────────────────────────────────
  // ROTA 404 — deve ser a ÚLTIMA
  // ─────────────────────────────────────────────
  // Se nenhuma rota anterior respondeu, cai aqui
  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Rota não encontrada.' })
  })

  // ─────────────────────────────────────────────
  // MIDDLEWARE DE ERRO GLOBAL
  // ─────────────────────────────────────────────
  // Captura erros não tratados em qualquer rota
  // O Express identifica esse middleware por ter 4 parâmetros (err, req, res, next)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Erro não tratado:', err)
    res.status(500).json({
      error: 'Erro interno do servidor.',
      // Em desenvolvimento, exibimos o stack trace para debug
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    })
  })

  return app
}
