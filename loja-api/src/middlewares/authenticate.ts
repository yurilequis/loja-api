// src/middlewares/authenticate.ts
//
// MIDDLEWARE DE AUTENTICAÇÃO
//
// O que é um middleware?
//   É uma função que fica "no meio" do caminho entre o cliente e a rota.
//   No Express, a ordem é: Request → Middleware1 → Middleware2 → Route Handler
//
//   Cada middleware recebe (req, res, next):
//     - req: objeto da requisição (headers, body, params...)
//     - res: objeto da resposta (para enviar resposta ao cliente)
//     - next: função para chamar o próximo middleware/rota
//
// Este middleware:
//   1. Lê o header "Authorization: Bearer <token>"
//   2. Valida o token JWT
//   3. Coloca os dados do usuário em req.user
//   4. Chama next() para continuar → ou retorna 401 se inválido

import type { Request, Response, NextFunction } from 'express'
import { verifyToken } from '../lib/auth.js'
import type { TokenPayload } from '../lib/auth.js'

// Estendemos o tipo Request do Express para incluir req.user
// Isso é necessário porque o Express não sabe que vamos adicionar essa propriedade
declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload
    }
  }
}

export function authenticate(req: Request, res: Response, next: NextFunction) {
  // O cliente envia o token no header:
  // Authorization: Bearer eyJhbGci...xyz
  const authHeader = req.headers.authorization

  if (!authHeader) {
    res.status(401).json({
      error: 'Token não fornecido. Faça login para obter um token.',
    })
    return
  }

  // O header tem o formato "Bearer <token>"
  // Separamos pelo espaço e pegamos a segunda parte
  const parts = authHeader.split(' ')
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    res.status(401).json({
      error: 'Formato de token inválido. Use: Authorization: Bearer <token>',
    })
    return
  }

  const token = parts[1]

  try {
    // verifyToken lança um erro se o token for inválido ou expirado
    const payload = verifyToken(token)

    // Guardamos o payload em req.user para usar nas rotas
    req.user = payload

    // Chama o próximo middleware ou a rota
    next()
  } catch {
    res.status(401).json({
      error: 'Token inválido ou expirado. Faça login novamente.',
    })
  }
}
