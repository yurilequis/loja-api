// src/middlewares/authorize.ts
//
// MIDDLEWARE DE AUTORIZAÇÃO
//
// Diferença importante:
//   AUTENTICAÇÃO = "Quem é você?" (verificar identidade)
//   AUTORIZAÇÃO  = "O que você pode fazer?" (verificar permissão)
//
// Este middleware verifica se o usuário autenticado tem o papel (role) necessário.
// Ele SEMPRE deve ser usado DEPOIS do middleware authenticate.
//
// Uso nas rotas:
//   router.delete('/users/:id', authenticate, authorize('ADMIN'), handler)
//   router.get('/orders', authenticate, authorize('USER', 'ADMIN'), handler)

import type { Request, Response, NextFunction } from 'express'

/**
 * Cria um middleware que verifica se o usuário tem um dos papéis permitidos.
 *
 * @param roles - Lista de papéis permitidos (ex: 'ADMIN', 'USER')
 * @returns Middleware Express
 *
 * Exemplo:
 *   authorize('ADMIN')         → só admins
 *   authorize('USER', 'ADMIN') → qualquer usuário autenticado
 */
export function authorize(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    // req.user é preenchido pelo middleware authenticate
    // Se não existir, o authenticate não foi chamado antes
    if (!req.user) {
      res.status(401).json({ error: 'Não autenticado.' })
      return
    }

    // Verifica se o papel do usuário está na lista de permitidos
    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        error: `Acesso negado. Esta rota requer o papel: ${roles.join(' ou ')}.`,
      })
      return
    }

    next()
  }
}
