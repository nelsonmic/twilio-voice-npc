import { BadRequestException, Injectable, type ArgumentMetadata, type PipeTransform } from '@nestjs/common';
import { z } from 'zod';

/** A request shape as a class, so Nest can see it at runtime: `class XDto extends createZodDto(schema) {}`. */
export function createZodDto<S extends z.ZodType>(schema: S) {
  class ZodDto {
    static readonly schema = schema;
  }
  return ZodDto as unknown as { new (): z.output<S>; readonly schema: S };
}

const schemaOf = (metatype: ArgumentMetadata['metatype']): z.ZodType | null => {
  const schema = (metatype as { schema?: unknown } | undefined)?.schema;
  return schema instanceof z.ZodType ? schema : null;
};

/** A route reads a body without declaring its shape. A coding mistake, so it answers 500. */
export class MissingBodySchemaError extends Error {
  constructor(where: string) {
    super(`@Body() without a zod DTO (${where}): declare its type with createZodDto`);
    this.name = 'MissingBodySchemaError';
  }
}

/**
 * Global validation. Every @Body() must be typed with a zod DTO, or the request fails, so a new
 * route can't forget to check its input. Query and params are checked when typed with one.
 * A bad request gets 400 with each problem's field and zod code, never the value sent.
 */
@Injectable()
export class ZodValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    const schema = schemaOf(metadata.metatype);
    if (!schema) {
      if (metadata.type === 'body') throw new MissingBodySchemaError(metadata.metatype?.name ?? 'untyped');
      return value;
    }
    const result = schema.safeParse(value);
    if (result.success) return result.data;
    throw new BadRequestException({
      message: 'invalid request',
      issues: result.error.issues.map((issue) => ({ path: issue.path.join('.'), code: issue.code })),
    });
  }
}
