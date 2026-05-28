// src/schemas/order.schemas.ts
import { z } from 'zod'

// Um item dentro do pedido
const orderItemSchema = z.object({
  productId: z.string().cuid('ID de produto inválido'),
  quantity: z
    .number()
    .int('Quantidade deve ser inteira')
    .positive('Quantidade deve ser maior que 0'),
})

export const createOrderSchema = z.object({
  // Um pedido precisa ter pelo menos 1 item
  items: z
    .array(orderItemSchema)
    .min(1, 'O pedido deve ter pelo menos 1 item'),
})

// Para atualizar o status (só ADMIN pode)
export const updateOrderStatusSchema = z.object({
  status: z.enum(['PENDING', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED'], {
    errorMap: () => ({
      message:
        'Status inválido. Use: PENDING, PAID, SHIPPED, DELIVERED ou CANCELLED',
    }),
  }),
})

export const listOrderQuerySchema = z.object({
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

  status: z
    .enum(['PENDING', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED'])
    .optional(),
})

export type CreateOrderInput = z.infer<typeof createOrderSchema>
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>
export type ListOrderQuery = z.infer<typeof listOrderQuerySchema>
