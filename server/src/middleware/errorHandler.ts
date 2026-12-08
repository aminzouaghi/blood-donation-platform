import { Request, Response, NextFunction } from 'express';

export const errorHandler = (
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  console.error('[Error]:', err);

  // Prisma unique constraint violation (code P2002)
  if (err?.code === 'P2002') {
    const target = (err.meta?.target as string[]) || [];
    res.status(409).json({
      error: 'Conflict: A record with this unique field already exists.',
      fields: target,
    });
    return;
  }

  // Prisma foreign key constraint violation (code P2003)
  if (err?.code === 'P2003') {
    res.status(400).json({
      error: 'Invalid reference: Related record does not exist.',
    });
    return;
  }

  // Default server error
  const status = err.status || 500;
  const message = err.message || 'Internal Server Error';

  res.status(status).json({
    error: message,
    ...(err.code && { code: err.code }),
    ...(typeof err.retryAfterSeconds === 'number' && {
      retryAfterSeconds: err.retryAfterSeconds,
    }),
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};
