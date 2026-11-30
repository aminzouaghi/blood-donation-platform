import { Request, Response, NextFunction } from 'express';
import { ZodError, ZodTypeAny } from 'zod';

const handleValidation = async (
  schema: ZodTypeAny,
  target: unknown
): Promise<unknown> => {
  return schema.parseAsync(target);
};

const sendZodError = (res: Response, error: ZodError): void => {
  res.status(400).json({
    error: 'Validation failed',
    details: error.errors.map((err) => ({
      field: err.path.join('.'),
      message: err.message,
    })),
  });
};

export const validateBody = (schema: ZodTypeAny) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      req.body = await handleValidation(schema, req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        sendZodError(res, error);
        return;
      }
      next(error);
    }
  };
};

export const validateParams = (schema: ZodTypeAny) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      req.params = (await handleValidation(schema, req.params)) as Request['params'];
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        sendZodError(res, error);
        return;
      }
      next(error);
    }
  };
};

export const validateQuery = (schema: ZodTypeAny) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      req.query = (await handleValidation(schema, req.query)) as Request['query'];
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        sendZodError(res, error);
        return;
      }
      next(error);
    }
  };
};
