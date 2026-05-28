// tests/unit/schemas.test.ts
//
// TESTES UNITÁRIOS — validações Zod
//
// Testamos se os schemas aceitam dados válidos e rejeitam inválidos.

import { describe, it, expect } from 'vitest'
import { registerSchema, loginSchema } from '../../src/schemas/auth.schemas.js'
import { createProductSchema } from '../../src/schemas/product.schemas.js'
import { createOrderSchema } from '../../src/schemas/order.schemas.js'

describe('registerSchema', () => {
  it('deve aceitar dados válidos', () => {
    const result = registerSchema.safeParse({
      name: 'João Silva',
      email: 'joao@email.com',
      password: '123456',
    })
    expect(result.success).toBe(true)
  })

  it('deve normalizar email para minúsculas', () => {
    const result = registerSchema.safeParse({
      name: 'Maria',
      email: 'MARIA@EMAIL.COM',
      password: '123456',
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.email).toBe('maria@email.com')
    }
  })

  it('deve rejeitar nome muito curto', () => {
    const result = registerSchema.safeParse({
      name: 'A', // Mínimo é 2 caracteres
      email: 'a@a.com',
      password: '123456',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.name).toBeDefined()
    }
  })

  it('deve rejeitar email inválido', () => {
    const result = registerSchema.safeParse({
      name: 'João',
      email: 'email-invalido', // Falta o @
      password: '123456',
    })
    expect(result.success).toBe(false)
  })

  it('deve rejeitar senha muito curta', () => {
    const result = registerSchema.safeParse({
      name: 'João',
      email: 'j@j.com',
      password: '123', // Mínimo é 6
    })
    expect(result.success).toBe(false)
  })

  it('deve rejeitar quando email está ausente', () => {
    const result = registerSchema.safeParse({
      name: 'João',
      password: '123456',
      // email ausente
    })
    expect(result.success).toBe(false)
  })
})

describe('loginSchema', () => {
  it('deve aceitar credenciais válidas', () => {
    const result = loginSchema.safeParse({
      email: 'user@email.com',
      password: 'qualquercoisa',
    })
    expect(result.success).toBe(true)
  })

  it('deve rejeitar senha vazia', () => {
    const result = loginSchema.safeParse({
      email: 'user@email.com',
      password: '',
    })
    expect(result.success).toBe(false)
  })
})

describe('createProductSchema', () => {
  it('deve aceitar produto válido', () => {
    const result = createProductSchema.safeParse({
      name: 'Notebook Dell',
      price: 3999.99,
      stock: 10,
      categoryId: 'clxyz123456789abcdefghijk', // cuid válido (25 chars)
    })
    expect(result.success).toBe(true)
  })

  it('deve rejeitar preço negativo', () => {
    const result = createProductSchema.safeParse({
      name: 'Produto',
      price: -100,
      categoryId: 'clxyz123456789abcdefghijk',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.price).toBeDefined()
    }
  })

  it('deve rejeitar estoque negativo', () => {
    const result = createProductSchema.safeParse({
      name: 'Produto',
      price: 100,
      stock: -5,
      categoryId: 'clxyz123456789abcdefghijk',
    })
    expect(result.success).toBe(false)
  })
})

describe('createOrderSchema', () => {
  it('deve aceitar pedido com itens válidos', () => {
    const result = createOrderSchema.safeParse({
      items: [
        { productId: 'clxyz123456789abcdefghijk', quantity: 2 },
        { productId: 'clxyz987654321zyxwvutsrqp', quantity: 1 },
      ],
    })
    expect(result.success).toBe(true)
  })

  it('deve rejeitar pedido sem itens', () => {
    const result = createOrderSchema.safeParse({ items: [] })
    expect(result.success).toBe(false)
  })

  it('deve rejeitar quantidade zero', () => {
    const result = createOrderSchema.safeParse({
      items: [{ productId: 'clxyz123456789abcdefghijk', quantity: 0 }],
    })
    expect(result.success).toBe(false)
  })
})
