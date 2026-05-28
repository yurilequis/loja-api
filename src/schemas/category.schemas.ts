// src/schemas/category.schemas.ts
import { z } from 'zod'

export const createCategorySchema = z.object({
  name: z
    .string({ required_error: 'Nome é obrigatório' })
    .min(2, 'Nome deve ter pelo menos 2 caracteres')
    .max(50)
    .trim(),

  description: z
    .string()
    .max(500, 'Descrição muito longa')
    .trim()
    .optional(),
})

// Para atualização, todos os campos são opcionais (PATCH)
// .partial() transforma todos os campos em opcionais
export const updateCategorySchema = createCategorySchema.partial()

// Schema para parâmetros de query (paginação e busca)
// Ex: GET /categories?page=2&limit=10&search=elet
export const listCategoryQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 1))
    .pipe(z.number().min(1, 'Página deve ser maior que 0')),

  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 10))
    .pipe(z.number().min(1).max(100, 'Limite máximo é 100')),

  search: z.string().optional(),
})

export type CreateCategoryInput = z.infer<typeof createCategorySchema>
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>
export type ListCategoryQuery = z.infer<typeof listCategoryQuerySchema>
