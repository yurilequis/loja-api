// tests/unit/auth.test.ts
//
// TESTES UNITÁRIOS — helpers de autenticação
//
// Testes unitários testam uma função isolada, sem dependências externas.
// Aqui testamos hashPassword, verifyPassword, signToken e verifyToken.

import { describe, it, expect } from 'vitest'
import { hashPassword, verifyPassword, signToken, verifyToken } from '../../src/lib/auth.js'

// describe agrupa testes relacionados
describe('hashPassword', () => {
  it('deve retornar um hash diferente da senha original', async () => {
    const password = '123456'
    const hash = await hashPassword(password)

    // O hash nunca deve ser igual à senha original
    expect(hash).not.toBe(password)

    // O hash do bcrypt sempre começa com $2b$ (indicador do algoritmo)
    expect(hash).toMatch(/^\$2[ab]\$/)
  })

  it('deve gerar hashes diferentes para a mesma senha', async () => {
    const password = '123456'
    const hash1 = await hashPassword(password)
    const hash2 = await hashPassword(password)

    // Cada chamada gera um salt diferente, então os hashes são diferentes
    // Isso é intencional e importante para segurança!
    expect(hash1).not.toBe(hash2)
  })

  it('deve gerar hashes com comprimento padrão do bcrypt', async () => {
    const hash = await hashPassword('qualquersenha')
    // Hashes bcrypt têm sempre 60 caracteres
    expect(hash).toHaveLength(60)
  })
})

describe('verifyPassword', () => {
  it('deve retornar true para senha correta', async () => {
    const password = 'minhasenha123'
    const hash = await hashPassword(password)

    const result = await verifyPassword(password, hash)
    expect(result).toBe(true)
  })

  it('deve retornar false para senha incorreta', async () => {
    const hash = await hashPassword('senhaoriginal')
    const result = await verifyPassword('senhaerrada', hash)
    expect(result).toBe(false)
  })

  it('deve retornar false para senha vazia', async () => {
    const hash = await hashPassword('minhasenha')
    const result = await verifyPassword('', hash)
    expect(result).toBe(false)
  })
})

describe('signToken', () => {
  it('deve retornar uma string no formato JWT (3 partes separadas por ponto)', () => {
    const token = signToken({ sub: 'user-id-123', email: 'test@test.com', role: 'USER' })

    // JWT tem 3 partes: header.payload.signature
    const parts = token.split('.')
    expect(parts).toHaveLength(3)
  })

  it('deve incluir os dados do payload no token', () => {
    const payload = { sub: 'abc123', email: 'user@email.com', role: 'ADMIN' }
    const token = signToken(payload)

    // Decodificamos para verificar se os dados estão lá
    const decoded = verifyToken(token)
    expect(decoded.sub).toBe(payload.sub)
    expect(decoded.email).toBe(payload.email)
    expect(decoded.role).toBe(payload.role)
  })
})

describe('verifyToken', () => {
  it('deve decodificar um token válido corretamente', () => {
    const payload = { sub: 'user123', email: 'a@a.com', role: 'USER' }
    const token = signToken(payload)
    const decoded = verifyToken(token)

    expect(decoded.sub).toBe(payload.sub)
    expect(decoded.email).toBe(payload.email)
  })

  it('deve lançar erro para token inválido', () => {
    // expect(...).toThrow() verifica que a função lança uma exceção
    expect(() => verifyToken('token.invalido.aqui')).toThrow()
  })

  it('deve lançar erro para token adulterado', () => {
    const token = signToken({ sub: '1', email: 'a@a.com', role: 'USER' })
    // Adulteramos o token (mudamos o último caractere)
    const tampered = token.slice(0, -1) + 'X'
    expect(() => verifyToken(tampered)).toThrow()
  })
})
