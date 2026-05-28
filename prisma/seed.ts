// prisma/seed.ts
//
// SEED DO BANCO DE DADOS
//
// O seed popula o banco com dados iniciais para desenvolvimento.
// Roda com: npm run db:seed
//
// NUNCA inclua dados reais de produção aqui!

import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Iniciando seed...')

  // Cria usuário admin
  const adminPassword = await bcrypt.hash('admin123', 10)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@loja.com' },
    update: {},
    create: {
      name: 'Administrador',
      email: 'admin@loja.com',
      password: adminPassword,
      role: 'ADMIN',
    },
  })
  console.log(`👤 Admin criado: ${admin.email}`)

  // Cria usuário comum
  const userPassword = await bcrypt.hash('user123', 10)
  const user = await prisma.user.upsert({
    where: { email: 'user@loja.com' },
    update: {},
    create: {
      name: 'Cliente Teste',
      email: 'user@loja.com',
      password: userPassword,
      role: 'USER',
    },
  })
  console.log(`👤 Usuário criado: ${user.email}`)

  // Cria categorias
  const eletronicos = await prisma.category.upsert({
    where: { name: 'Eletrônicos' },
    update: {},
    create: {
      name: 'Eletrônicos',
      description: 'Smartphones, notebooks, tablets e acessórios',
    },
  })

  const roupas = await prisma.category.upsert({
    where: { name: 'Roupas' },
    update: {},
    create: {
      name: 'Roupas',
      description: 'Moda masculina, feminina e infantil',
    },
  })

  const livros = await prisma.category.upsert({
    where: { name: 'Livros' },
    update: {},
    create: {
      name: 'Livros',
      description: 'Físicos e digitais',
    },
  })
  console.log('📁 Categorias criadas')

  // Cria produtos
  await prisma.product.createMany({
    skipDuplicates: true,
    data: [
      {
        name: 'iPhone 15 Pro',
        description: 'Apple iPhone 15 Pro 256GB',
        price: 8999.99,
        stock: 15,
        categoryId: eletronicos.id,
      },
      {
        name: 'Notebook Dell Inspiron',
        description: 'Intel Core i7, 16GB RAM, 512GB SSD',
        price: 4599.00,
        stock: 8,
        categoryId: eletronicos.id,
      },
      {
        name: 'Fone Bluetooth Sony',
        description: 'WH-1000XM5 com cancelamento de ruído',
        price: 1899.00,
        stock: 25,
        categoryId: eletronicos.id,
      },
      {
        name: 'Camiseta Básica',
        description: '100% algodão, disponível em várias cores',
        price: 49.90,
        stock: 100,
        categoryId: roupas.id,
      },
      {
        name: 'Clean Code',
        description: 'Robert C. Martin — Um manual de artesanato ágil de software',
        price: 79.90,
        stock: 30,
        categoryId: livros.id,
      },
    ],
  })
  console.log('📦 Produtos criados')

  console.log('\n✅ Seed concluído!')
  console.log('\nCredenciais de acesso:')
  console.log('  Admin: admin@loja.com / admin123')
  console.log('  User:  user@loja.com  / user123')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
