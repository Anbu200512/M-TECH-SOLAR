import { validationResult } from 'express-validator';
import { fail } from '../utils/http.js';

export const validate = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  return fail(res, 'Validation failed', 422, result.array().map((e) => ({ field: e.path, message: e.msg })));
};
