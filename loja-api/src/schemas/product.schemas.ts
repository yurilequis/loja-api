// src/schemas/product.schemas.ts
import { z } from 'zod'

export const createProductSchema = z.object({
  name: z
    .string({ required_error: 'Nome é obrigatório' })
    .min(2, 'Nome deve ter pelo menos 2 caracteres')
    .max(200)
    .trim(),

  description: z.string().max(1000).trim().optional(),

  price: z
    .number({ required_error: 'Preço é obrigatório' })
    .positive('Preço deve ser positivo')
    .multipleOf(0.01, 'Preço deve ter no máximo 2 casas decimais'),

  stock: z
    .number()
    .int('Estoque deve ser um número inteiro')
    .min(0, 'Estoque não pode ser negativo')
    .default(0),

  categoryId: z
    .string({ required_error: 'Categoria é obrigatória' })
    .cuid('ID de categoria inválido'),
})

export const updateProductSchema = createProductSchema.partial()

export const listProductQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 1))
    .pipe(z.number().min(1)),

  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 10))
    .pipe(z.number().min(1).max(100)),

  search: z.string().optional(),

  categoryId: z.string().optional(),

  // Filtro de preço
  minPrice: z
    .string()
    .optional()
    .transform((val) => (val ? parseFloat(val) : undefined)),

  maxPrice: z
    .string()
    .optional()
    .transform((val) => (val ? parseFloat(val) : undefined)),
})

export type CreateProductInput = z.infer<typeof createProductSchema>
export type UpdateProductInput = z.infer<typeof updateProductSchema>
export type ListProductQuery = z.infer<typeof listProductQuerySchema>
