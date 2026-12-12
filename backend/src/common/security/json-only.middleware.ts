import type { NextFunction, Request, Response } from 'express';
import type { ErrorBody } from '../errors/app.exception.js';
import { ErrorCode } from '../errors/error-codes.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Gövdesi olan isteklerde yalnızca `Content-Type: application/json` kabul edilir (plan 6, 7.2.2).
 * Böylece başka bir sitedeki düz HTML formu (urlencoded, multipart, text/plain) API'ye istek atamaz.
 * Gövdesi olmayan istekler (ör. çıkış) bu kontrolden geçer; onları `Origin` kontrolü korur.
 */
export function jsonOnly(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const hasBody =
    Number(request.headers['content-length'] ?? 0) > 0 ||
    request.headers['transfer-encoding'] !== undefined;

  if (
    SAFE_METHODS.has(request.method) ||
    !hasBody ||
    request.is('application/json')
  ) {
    next();
    return;
  }

  const body: ErrorBody = {
    statusCode: 400,
    code: ErrorCode.ValidationError,
    message: 'İstek gövdesi JSON olmalı (Content-Type: application/json).',
  };
  response.status(body.statusCode).json(body);
}
