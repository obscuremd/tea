import { z } from 'zod';
import { badRequest } from './errors';

/**
 * Checks untrusted input (body, query, params) against a schema. On failure it throws a 400 whose
 * `errors` say which field is wrong, e.g. { email: ["Invalid email address"] }.
 * Validating every input also stops "operator injection" ({ "$gt": "" } sent where a string belongs).
 */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const errors: Record<string, string[]> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join('.') || '_';
    (errors[key] ??= []).push(issue.message);
  }
  const first = result.error.issues[0];
  const where = first?.path.length ? `${first.path.join('.')}: ` : '';
  throw badRequest(`${where}${first?.message ?? 'Invalid input'}`, 'validation', errors);
}

export const objectId = z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid id');
export const cursor = z.string().max(200).optional().nullable();
