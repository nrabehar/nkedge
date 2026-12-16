import { z } from 'zod'

export const paramValueSchema = z.union([z.number(), z.boolean(), z.string()])
