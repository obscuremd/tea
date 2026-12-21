import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { config } from '../config';
import { HttpError, STATUS_TITLES } from '../lib/errors';

export const notFoundHandler: RequestHandler = (req, res) => {
  res
    .status(404)
    .json({ title: 'Not found', status: 404, detail: `No route for ${req.method} ${req.path}` });
};

/** Every error ends here and leaves as RFC 7807 JSON: { title, status, detail, code, errors }. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  let status = 500;
  let detail = 'Something went wrong on our side. Please try again.';
  let code: string | undefined;
  let errors: Record<string, string[]> | undefined;

  if (err instanceof HttpError) {
    ({ status, detail, code, errors } = err);
  } else if (err instanceof mongoose.Error.CastError) {
    status = 404;
    detail = 'Not found.';
    code = 'not_found';
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    detail = 'The request body is not valid JSON.';
    code = 'bad_json';
  } else if (err?.type === 'entity.too.large') {
    status = 413;
    detail = 'The request is too large.';
  } else if (err?.code === 11000) {
    status = 409;
    detail = 'That already exists.';
    code = 'duplicate';
  } else if (!config.isTest) {
    console.error(err);
  }

  res
    .status(status)
    .json({ title: STATUS_TITLES[status] ?? 'Error', status, detail, code, errors });
};
