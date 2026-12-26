// Secrets come from HashiCorp Vault, never from the image or the prompt.
// The app authenticates with AppRole, reads one KV v2 path, and verifies
// each value against the SHA-256 fingerprint recorded in .env at deploy
// time. A hash cannot recover a secret, it only proves the value read
// from Vault is the value the deploy generated or the owner provided.
import { createHash } from 'node:crypto';

const SECRET_KEYS = [
  'OPENAI_API_KEY',
  'LANGFUSE_PUBLIC_KEY',
  'LANGFUSE_SECRET_KEY',
  'EVOGO_API_KEY',
  'DATABASE_URL',
  'OWNER_WHATSAPP_NUMBER',
] as const;

function fingerprint(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

async function vaultJson(
  url: string,
  init: RequestInit,
  what: string,
): Promise<Record<string, any>> {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Vault ${what} failed: HTTP ${response.status}`);
  }
  return (await response.json()) as Record<string, any>;
}

export async function loadVaultSecrets(): Promise<void> {
  const addr = process.env.VAULT_ADDR?.replace(/\/$/, '');
  const roleId = process.env.VAULT_ROLE_ID;
  const secretId = process.env.VAULT_SECRET_ID;
  if (!addr || !roleId || !secretId) return; // plain .env development

  const path =
    process.env.VAULT_SECRET_PATH ?? 'secret/data/whatsapp-local-agent';

  const login = await vaultJson(
    `${addr}/v1/auth/approle/login`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ role_id: roleId, secret_id: secretId }),
    },
    'AppRole login',
  );
  const token = login.auth?.client_token as string | undefined;
  if (!token) throw new Error('Vault AppRole login returned no token');

  const read = await vaultJson(
    `${addr}/v1/${path}`,
    { headers: { 'x-vault-token': token } },
    'secret read',
  );
  const data = (read.data?.data ?? {}) as Record<string, string>;

  for (const key of SECRET_KEYS) {
    const value = data[key];
    if (!value) continue;
    const expected = process.env[`${key}_SHA256`];
    if (expected && fingerprint(value) !== expected) {
      throw new Error(
        `Vault secret ${key} does not match its .env fingerprint`,
      );
    }
    process.env[key] = value;
  }
}
