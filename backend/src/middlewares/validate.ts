import { NextFunction, Request, Response } from 'express';
import { AnyZodObject, ZodError } from 'zod';
import { ApiError } from '../utils/ApiError';

/** Validates { body, query, params } and replaces them with parsed values */
export const validate =
  (schema: AnyZodObject) =>
  (req: Request, _res: Response, next: NextFunction) => {
    try {
      const parsed = schema.parse({ body: req.body, query: req.query, params: req.params });
      if (parsed.body !== undefined) req.body = parsed.body;
      if (parsed.query !== undefined) Object.defineProperty(req, 'query', { value: parsed.query, writable: true });
      if (parsed.params !== undefined) req.params = parsed.params;
      next();
    } catch (e) {
      if (e instanceof ZodError) return next(ApiError.badRequest('Validation failed', e.flatten()));
      next(e);
    }
  };
