// src/server.ts
//
// BOOTSTRAP DO SERVIDOR
//
// Este arquivo é o ponto de entrada da aplicação.
// Ele:
//   1. Cria o app Express (via createApp)
//   2. Inicia o servidor na porta configurada
//   3. Trata o encerramento gracioso (Ctrl+C)
//
// Separamos o bootstrap do app para que os testes possam importar
// o createApp() sem iniciar um servidor real.

import 'dotenv/config' // Carrega as variáveis do .env antes de tudo
import { createApp } from './app.js'
import { prisma } from './lib/prisma.js'

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000

async function main() {
  const app = createApp()

  const server = app.listen(PORT, () => {
    console.log(`\n🚀 Servidor rodando em http://localhost:${PORT}`)
    console.log(`📖 Docs (Swagger): http://localhost:${PORT}/docs`)
    console.log(`❤️  Health check: http://localhost:${PORT}/health\n`)
  })

  // Encerramento gracioso: quando recebemos SIGTERM ou SIGINT,
  // fechamos as conexões pendentes antes de sair
  // Isso evita perda de dados em operações em andamento
  const shutdown = async () => {
    console.log('\nEncerrando servidor...')
    server.close(async () => {
      await prisma.$disconnect()
      console.log('Conexões fechadas. Até mais! 👋')
      process.exit(0)
    })
  }

  process.on('SIGTERM', shutdown) // Kill do processo (ex: Docker stop)
  process.on('SIGINT', shutdown)  // Ctrl+C no terminal
}

main().catch(console.error)
