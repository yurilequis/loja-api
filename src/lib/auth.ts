// src/lib/auth.ts
//
// Este arquivo contém todas as funções relacionadas à autenticação:
//   - hashPassword: transforma senha em hash seguro
//   - verifyPassword: compara senha com hash
//   - signToken: cria um JWT (token de acesso)
//   - verifyToken: valida e decodifica um JWT

import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

// ─────────────────────────────────────────────
// CONFIGURAÇÃO
// ─────────────────────────────────────────────

// O "segredo" é uma string secreta usada para assinar os tokens.
// Se alguém souber o segredo, pode forjar tokens! Guarde-o bem.
const JWT_SECRET = process.env.JWT_SECRET ?? 'fallback-secret-for-tests'
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '7d'

// SALT ROUNDS: define o "custo" do bcrypt.
// Quanto maior, mais seguro, mas mais lento.
// 10 é o padrão recomendado (leva ~100ms — aceitável para login)
const SALT_ROUNDS = 10

// ─────────────────────────────────────────────
// TIPOS
// ─────────────────────────────────────────────

// O payload é o que fica "dentro" do JWT (visível para quem tem o token)
// NUNCA coloque a senha aqui!
export interface TokenPayload {
  sub: string   // "subject" — convenção JWT para o ID do usuário
  email: string
  role: string
}

// ─────────────────────────────────────────────
// SENHAS
// ─────────────────────────────────────────────

/**
 * Transforma uma senha em texto puro em um hash seguro.
 *
 * Como o bcrypt funciona:
 *   1. Gera um "salt" aleatório (string única para cada hash)
 *   2. Combina a senha com o salt
 *   3. Aplica um algoritmo de hash muitas vezes (2^SALT_ROUNDS vezes)
 *
 * O resultado é diferente a cada chamada, mesmo para a mesma senha!
 * Isso é intencional — protege contra ataques de "rainbow table".
 *
 * Exemplo:
 *   hashPassword("123456") → "$2b$10$xK9...abc" (70 chars)
 *   hashPassword("123456") → "$2b$10$yZ3...xyz" (diferente!)
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS)
}

/**
 * Verifica se uma senha em texto puro corresponde a um hash.
 *
 * O bcrypt extrai o salt do hash e refaz o cálculo.
 * Se o resultado bater, a senha está correta.
 *
 * Exemplo:
 *   verifyPassword("123456", "$2b$10$xK9...abc") → true
 *   verifyPassword("654321", "$2b$10$xK9...abc") → false
 */
export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

// ─────────────────────────────────────────────
// TOKENS JWT
// ─────────────────────────────────────────────

/**
 * Cria um JWT (JSON Web Token) com os dados do usuário.
 *
 * Estrutura de um JWT: header.payload.signature
 *   - header: algoritmo usado (HS256)
 *   - payload: dados que colocamos (sub, email, role)
 *   - signature: hash do header+payload com o JWT_SECRET
 *
 * O token resultante parece: "eyJhbGci...xyz"
 * Você pode decodificar o payload em jwt.io (sem o segredo),
 * mas NÃO pode forjar a assinatura sem o segredo.
 */
export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  })
}

/**
 * Verifica e decodifica um JWT.
 *
 * Lança erro se:
 *   - O token foi adulterado (assinatura inválida)
 *   - O token expirou
 *   - O token está mal formado
 *
 * Se for válido, retorna o payload com os dados do usuário.
 */
export function verifyToken(token: string): TokenPayload {
  // jwt.verify pode retornar string | JwtPayload, fazemos cast seguro
  const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload
  return decoded
}
