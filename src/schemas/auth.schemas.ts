// src/schemas/auth.schemas.ts
//
// SCHEMAS DE VALIDAÇÃO COM ZOD
//
// O Zod é uma biblioteca de validação de dados.
// Você define um "schema" (estrutura esperada) e o Zod verifica se os dados
// recebidos seguem essa estrutura.
//
// Por que validar?
//   Sem validação, alguém pode enviar { email: 123, password: null }
//   e seu código vai quebrar ou salvar lixo no banco.
//
// Como o Zod funciona:
//   1. Você define o schema: z.object({ email: z.string().email() })
//   2. Você chama schema.parse(data) ou schema.safeParse(data)
//   3. Se inválido, o Zod lança erro com detalhes do problema

import { z } from 'zod'

// ─────────────────────────────────────────────
// REGISTRO DE USUÁRIO
// ─────────────────────────────────────────────
export const registerSchema = z.object({
  name: z
    .string({ required_error: 'Nome é obrigatório' })
    .min(2, 'Nome deve ter pelo menos 2 caracteres')
    .max(100, 'Nome deve ter no máximo 100 caracteres')
    .trim(), // Remove espaços no início/fim

  email: z
    .string({ required_error: 'Email é obrigatório' })
    .email('Email inválido')
    .toLowerCase(), // Normaliza para minúsculas

  password: z
    .string({ required_error: 'Senha é obrigatória' })
    .min(6, 'Senha deve ter pelo menos 6 caracteres')
    .max(100, 'Senha muito longa'),
})

// ─────────────────────────────────────────────
// LOGIN
// ─────────────────────────────────────────────
export const loginSchema = z.object({
  email: z.string().email('Email inválido').toLowerCase(),
  password: z.string().min(1, 'Senha é obrigatória'),
})

// Tipos TypeScript inferidos a partir dos schemas
// z.infer<typeof schema> extrai o tipo do schema
export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
