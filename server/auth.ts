import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

// Segredo de assinatura JWT/HMAC em memória caso não haja variável de ambiente (nunca hardcoded)
const SESSION_SIGNING_KEY = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

interface AdminTokenPayload {
  email: string;
  iat: number;
  exp: number;
}

export function getAdminAuthStatus(): {
  claimed: boolean;
  envConfigured: boolean;
  adminEmail: string | null;
} {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  const row = db.prepare(`SELECT email FROM admin_credentials WHERE id = 1`).get() as
    | { email: string }
    | undefined;

  return {
    claimed: Boolean(envPasscode || row),
    envConfigured: Boolean(envPasscode),
    adminEmail: process.env.ADMIN_EMAIL?.trim() || row?.email || null,
  };
}

export async function claimInitialAdmin(email: string, password: string): Promise<{ token: string; email: string }> {
  const status = getAdminAuthStatus();
  if (status.envConfigured) {
    throw new Error('A senha administrativa já está definida via variável de ambiente ADMIN_PASSCODE.');
  }
  if (status.claimed) {
    throw new Error('O acesso administrativo já foi configurado anteriormente.');
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail.includes('@') || password.length < 6) {
    throw new Error('Informe um e-mail válido e uma senha com pelo menos 6 caracteres.');
  }

  const hash = await bcrypt.hash(password, 12);
  db.prepare(`INSERT INTO admin_credentials (id, email, password_hash) VALUES (1, ?, ?)`).run(
    normalizedEmail,
    hash
  );

  const token = issueAdminToken(normalizedEmail);
  return { token, email: normalizedEmail };
}

export async function verifyAdminLogin(email: string, password: string): Promise<{ token: string; email: string }> {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const normalizedEmail = email.trim().toLowerCase();

  if (envPasscode) {
    if (envEmail && normalizedEmail !== envEmail) {
      throw new Error('Credenciais inválidas.');
    }
    const inputBuf = Buffer.from(password);
    const targetBuf = Buffer.from(envPasscode);
    if (inputBuf.length !== targetBuf.length || !crypto.timingSafeEqual(inputBuf, targetBuf)) {
      throw new Error('Credenciais inválidas.');
    }
    return { token: issueAdminToken(normalizedEmail || envEmail || 'admin@brasilrural.com.br'), email: normalizedEmail };
  }

  const row = db.prepare(`SELECT email, password_hash FROM admin_credentials WHERE id = 1`).get() as
    | { email: string; password_hash: string }
    | undefined;
  if (!row) {
    throw new Error('Administrador ainda não configurado. Crie a senha inicial primeiro.');
  }
  if (normalizedEmail !== row.email.toLowerCase()) {
    throw new Error('Credenciais inválidas.');
  }
  const ok = await bcrypt.compare(password, row.password_hash);
  if (!ok) {
    throw new Error('Credenciais inválidas.');
  }
  return { token: issueAdminToken(row.email), email: row.email };
}

export function issueAdminToken(email: string): string {
  const payload: AdminTokenPayload = {
    email,
    iat: Date.now(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminTokenPayload;
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação administrativa necessária.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sessão administrativa expirada ou inválida.' });
    return;
  }
  (req as Request & { adminEmail?: string }).adminEmail = payload.email;
  next();
}
