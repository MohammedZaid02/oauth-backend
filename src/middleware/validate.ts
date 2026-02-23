import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';


export const validate = (schema: ZodSchema) =>
    (req: Request, _res: Response, next: NextFunction): void => {
        const result = schema.safeParse({ body: req.body, params: req.params, query: req.query });
        if (!result.success) {
            next(result.error);
            return;
        }
        
        req.body = (result.data as { body: unknown }).body;
        next();
    };
