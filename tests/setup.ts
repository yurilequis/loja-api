// tests/setup.ts
//
// CONFIGURAÇÃO DOS TESTES
//
// Este arquivo roda ANTES de cada suite de testes (configurado em vitest.config.ts).
// Aqui:
//   1. Definimos variáveis de ambiente de teste
//   2. Limpamos o banco antes de cada teste individual
//
// Por que limpar antes de cada teste?
//   Garante isolamento: o resultado de um teste não afeta o próximo.
//   Ex: se criarmos um usuário no teste A, ele não aparece no teste B.

import { beforeAll, afterAll, beforeEach } from 'vitest'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

const testDbPath = resolve(dirname(fileURLToPath(import.meta.url)), '../prisma/test.db')

// Define o ambiente como "test" para usar o banco de testes
process.env.NODE_ENV = 'test'
process.env.TEST_DATABASE_URL = `file:${testDbPath}`
process.env.DATABASE_URL = `file:${testDbPath}`
process.env.JWT_SECRET = 'test-secret-key-for-tests-only-abc123'
process.env.JWT_EXPIRES_IN = '1h'

const { prisma } = await import('../src/lib/prisma.js')

// beforeAll: roda UMA VEZ antes de todos os testes do arquivo
// O banco já foi criado via migration — apenas verificamos a conexão
beforeAll(async () => {
  // Testa a conexão com o banco
  await prisma.$connect()
})

// beforeEach: roda ANTES DE CADA teste individual
// Apaga todos os dados para garantir isolamento
beforeEach(async () => {
  // ORDEM IMPORTA: apaga filhos antes dos pais (respeita foreign keys)
  await prisma.orderItem.deleteMany()
  await prisma.order.deleteMany()
  await prisma.product.deleteMany()
  await prisma.category.deleteMany()
  await prisma.user.deleteMany()
})

// afterAll: roda UMA VEZ após todos os testes
afterAll(async () => {
  await prisma.$disconnect()
})
