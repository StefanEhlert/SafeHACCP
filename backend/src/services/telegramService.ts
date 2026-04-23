const TELEGRAM_API = 'https://api.telegram.org';
const CONNECTION_TOKEN_TTL_MS = 15 * 60 * 1000;

interface PendingConnection {
  routeId: string;
  token: string;
  createdAt: number;
}

const pendingConnections = new Map<string, PendingConnection>();

function cleanupExpired(): void {
  const now = Date.now();
  for (const [token, p] of pendingConnections) {
    if (now - p.createdAt > CONNECTION_TOKEN_TTL_MS) {
      pendingConnections.delete(token);
    }
  }
}

export function createConnectionToken(routeId: string): { token: string; link: string } {
  cleanupExpired();
  const token = 'sh' + crypto.randomUUID().replace(/-/g, '').slice(0, 24);
  pendingConnections.set(token, { routeId, token, createdAt: Date.now() });
  return { token, link: '' };
}

export function getPendingConnection(token: string): PendingConnection | null {
  const p = pendingConnections.get(token);
  if (!p) return null;
  if (Date.now() - p.createdAt > CONNECTION_TOKEN_TTL_MS) {
    pendingConnections.delete(token);
    return null;
  }
  return p;
}

export function consumeConnectionToken(token: string): PendingConnection | null {
  const p = getPendingConnection(token);
  if (p) pendingConnections.delete(token);
  return p;
}

export async function getBotInfo(botToken: string): Promise<{ username: string } | { error: string }> {
  try {
    const res = await fetch(`${TELEGRAM_API}/bot${botToken}/getMe`);
    const data = (await res.json()) as { ok?: boolean; result?: { username: string }; description?: string };
    if (data.ok && data.result?.username) {
      return { username: data.result.username };
    }
    return { error: data.description ?? 'Bot-Info konnte nicht geladen werden.' };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Verbindung fehlgeschlagen' };
  }
}

interface TelegramUpdate {
  update_id: number;
  message?: {
    chat: { id: number };
    text?: string;
  };
}

export async function fetchUpdates(
  botToken: string,
  offset?: number
): Promise<{ updates: TelegramUpdate[]; nextOffset: number }> {
  const url = new URL(`${TELEGRAM_API}/bot${botToken}/getUpdates`);
  if (offset != null) url.searchParams.set('offset', String(offset));
  url.searchParams.set('timeout', '3');
  const res = await fetch(url.toString());
  const data = (await res.json()) as { ok?: boolean; result?: TelegramUpdate[] };
  const updates = data.ok && Array.isArray(data.result) ? data.result : [];
  const nextOffset = updates.length > 0
    ? Math.max(...updates.map((u) => u.update_id)) + 1
    : (offset ?? 0);
  return { updates, nextOffset };
}

export function extractStartToken(text: string | undefined): string | null {
  if (!text || !text.startsWith('/start')) return null;
  const parts = text.trim().split(/\s+/);
  return parts[1] ?? null;
}

export async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch(`${TELEGRAM_API}/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
    const data = (await res.json()) as { ok?: boolean; description?: string };
    if (data.ok) return { success: true };
    return { success: false, error: data.description ?? 'Senden fehlgeschlagen' };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Unbekannter Fehler' };
  }
}
