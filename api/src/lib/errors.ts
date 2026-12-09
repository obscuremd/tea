/**
 * Throw an HttpError anywhere in a route and the error middleware turns it into a JSON "problem"
 * ({ title, status, detail, code }) that the app and website show to the user.
 */
export class HttpError extends Error {
  constructor(
    public status: number,
    public detail: string,
    public code?: string,
    public errors?: Record<string, string[]>
  ) {
    super(detail);
  }
}

export const badRequest = (detail: string, code?: string, errors?: Record<string, string[]>) =>
  new HttpError(400, detail, code, errors);
export const unauthorized = (detail = 'Please sign in again.', code = 'unauthorized') =>
  new HttpError(401, detail, code);
export const forbidden = (detail = "You can't do that.", code = 'forbidden') =>
  new HttpError(403, detail, code);
export const notFound = (detail = 'Not found.') => new HttpError(404, detail, 'not_found');
export const conflict = (detail: string, code = 'conflict') => new HttpError(409, detail, code);

export const STATUS_TITLES: Record<number, string> = {
  400: 'Bad request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not found',
  409: 'Conflict',
  413: 'Too large',
  429: 'Too many requests',
  500: 'Something went wrong',
  501: 'Not available yet',
  503: 'Service unavailable',
};
