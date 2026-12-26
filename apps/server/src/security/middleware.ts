import crypto from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';

export interface SecurityOptions {
  allowedPorts: Set<number>;
  sessionToken: string;
}

export function createSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function isAllowedHost(hostHeader: string | undefined, allowedPorts: Set<number>): boolean {
  if (!hostHeader) return false;
  const trimmed = hostHeader.trim().toLowerCase();
  const match = trimmed.match(/^([a-z0-9.\-[\]]+)(?::(\d+))?$/);
  if (!match) return false;
  const hostname = match[1];
  const port = match[2] ? Number(match[2]) : 80;
  const isLoopback =
    hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '[::1]';
  if (!isLoopback) return false;
  if (allowedPorts.size === 0) return true;
  return allowedPorts.has(port) || port === 80;
}

export function isAllowedOrigin(
  originHeader: string | undefined,
  allowedPorts: Set<number>,
): boolean {
  if (!originHeader) return true; // Non-browser / same-origin direct requests may omit Origin
  try {
    const parsed = new URL(originHeader);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const isLoopback =
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '::1';
    if (!isLoopback) return false;
    const port = parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80;
    return allowedPorts.size === 0 || allowedPorts.has(port);
  } catch {
    return false;
  }
}

export function verifySessionToken(
  provided: string | undefined,
  expected: string,
): boolean {
  if (!provided || provided.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expected, 'utf8'));
  } catch {
    return false;
  }
}

export function makeHostGuard(options: SecurityOptions) {
  return async function hostGuard(req: FastifyRequest, reply: FastifyReply) {
    if (!isAllowedHost(req.headers.host, options.allowedPorts)) {
      return reply.code(403).send({ error: 'Forbidden host header' });
    }
    if (!isAllowedOrigin(req.headers.origin, options.allowedPorts)) {
      return reply.code(403).send({ error: 'Forbidden origin header' });
    }
  };
}

export function makeSessionGuard(sessionToken: string) {
  return async function sessionGuard(req: FastifyRequest, reply: FastifyReply) {
    const headerVal = req.headers['x-session-token'];
    const token = typeof headerVal === 'string' ? headerVal : undefined;
    if (!verifySessionToken(token, sessionToken)) {
      return reply.code(401).send({ error: 'Invalid or missing X-Session-Token' });
    }
  };
}
