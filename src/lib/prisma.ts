// src/lib/prisma.ts
//
// Cliente Prisma usando @libsql/client + engine WASM.
//
// Por que WASM em vez do engine nativo?
//   O engine nativo (libquery_engine.so.node) é um binário Rust que precisa ser
//   baixado do servidor da Prisma durante o "npm install". Em ambientes sem
//   acesso ao binaries.prisma.sh (CI restrito, ambientes offline) isso falha.
//   O engine WASM (query_engine_bg.wasm) já vem junto com o @prisma/client e
//   roda em qualquer plataforma sem dependências externas.
//
// Na SUA máquina, após rodar "npm install" e "npx prisma generate", o engine
// nativo será baixado automaticamente e funcionará da forma convencional.

import { createClient } from '@libsql/client'
import { PrismaLibSQL } from '@prisma/adapter-libsql'
import { PrismaClient } from '@prisma/client'

function getDatabaseUrl(): string {
  if (process.env.NODE_ENV === 'test') {
    return process.env.TEST_DATABASE_URL ?? 'file:./prisma/test.db'
  }
  return process.env.DATABASE_URL ?? 'file:./prisma/dev.db'
}

function createPrismaClient() {
  const url = getDatabaseUrl()
  const libsql = createClient({ url })
  const adapter = new PrismaLibSQL(libsql)
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })
}

// Singleton: garante que exista apenas UMA instância do Prisma na aplicação
const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}
