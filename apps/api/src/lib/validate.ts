import { vValidator } from '@hono/valibot-validator';
import type { GenericSchema } from 'valibot';
import type { ValidationTargets } from 'hono';

/** valibot validator that answers in the shared error format. */
export const valid = <T extends GenericSchema, K extends keyof ValidationTargets>(
  target: K,
  schema: T,
) =>
  vValidator(target, schema, (result, c) => {
    if (!result.success) {
      const issue = result.issues[0];
      const path = issue?.path?.map((p) => String(p.key)).join('.') ?? '';
      return c.json(
        {
          error: {
            code: 'invalid_input',
            message: `${path ? path + ': ' : ''}${issue?.message ?? 'Invalid input'}`,
          },
        },
        400,
      );
    }
  });
