import { z } from 'zod';
import { idParam, phone, roleEnum } from './common';

export const loginSchema = z.object({
  body: z.object({ email: z.string().email().toLowerCase(), password: z.string().min(1) }).strict(),
});

export const createUserSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2).max(100),
      email: z.string().email().toLowerCase(),
      phone: phone.optional(),
      role: roleEnum,
      password: z.string().min(8).max(100),
    })
    .strict(),
});

export const updateUserSchema = z.object({
  params: idParam,
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      phone: phone.nullable().optional(),
      role: roleEnum.optional(),
      password: z.string().min(8).max(100).optional(),
      isActive: z.boolean().optional(),
    })
    .strict(),
});

export const listUsersSchema = z.object({
  query: z.object({ role: roleEnum.optional(), q: z.string().optional() }),
});
