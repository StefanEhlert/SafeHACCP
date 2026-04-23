import type { FastifyInstance } from 'fastify';
import { getCouchDb } from '../services/couch.js';
import { sendTestPage, sanitizeAddress } from '../services/printer.js';
import { testConnection, type ConnectionType, type ConnectionParams } from '../services/connectionTest.js';

const CONFIG_DOC_ID = 'config';

export type DbConnectionType = ConnectionType;

export interface DbConnection {
  id: string;
  name: string;
  type: DbConnectionType;
  status?: 'ok' | 'error' | 'unknown';
  statusMessage?: string;
  params: ConnectionParams;
}

export type DataChannelAcquisition = 'table_per_channel' | 'single_row_per_channel' | 'document_per_channel';

export interface DataChannel {
  id: string;
  name: string;
  connectionId: string;
  acquisitionType: DataChannelAcquisition;
  status?: 'ok' | 'error' | 'unknown';
  statusMessage?: string;
  tableName?: string;
  timestampColumn?: string;
  valueColumn?: string;
  /** Offset für Temperaturkanäle (wird zu value addiert bei Auslieferung) */
  offset?: number;
}

export type AlarmRouteType = 'email' | 'telegram' | 'mqtt' | 'safehaccpmobile' | 'callmebot';

export interface AlarmRoute {
  id: string;
  name: string;
  type: AlarmRouteType;
  /** ISO-Datum der letzten erfolgreichen Verbindungstests (email/telegram/mqtt/callmebot) */
  lastTestedAt?: string;
  params: {
    /** E-Mail: Empfängeradressen, SMTP */
    to?: string;
    smtpHost?: string;
    smtpPort?: number;
    smtpEncryption?: 'none' | 'starttls' | 'tls';
    smtpUser?: string;
    smtpPass?: string;
    /** Telegram: Bot-Token, Chat-IDs ( mehrere Empfänger ) */
    botToken?: string;
    chatId?: string; /** @deprecated – für Rückwärtskompatibilität, nutze chatIds */
    chatIds?: string[];
    /** MQTT: Topic */
    topic?: string;
    /** safeHACCPmobile: Benutzer-IDs */
    userIds?: string[];
    /** CallMeBot: whatsapp | telegram, apikey, phone (WhatsApp), user (Telegram @username) */
    callmebotSubType?: 'whatsapp' | 'telegram';
    callmebotApikey?: string;
    callmebotPhone?: string;
    callmebotUser?: string;
  };
}

/** Gespeicherte SMTP-Verbindungen (wiederverwendbar, Fallback-Reihenfolge) */
export interface SmtpConfig {
  smtpHost: string;
  smtpPort?: number;
  smtpEncryption?: 'none' | 'starttls' | 'tls';
  smtpUser?: string;
  smtpPass?: string;
}

function smtpKey(c: { smtpHost?: string; smtpPort?: number }): string {
  const h = (c.smtpHost ?? '').trim().toLowerCase();
  const p = c.smtpPort ?? 587;
  return `${h}:${p}`;
}

interface ConfigDoc {
  _id: string;
  _rev?: string;
  maria?: { host: string; port: number; user: string; database: string };
  connections?: DbConnection[];
  channels?: DataChannel[];
  mqtt?: { enabled: boolean; url: string; topicPrefix: string };
  printers?: { list: { name: string; address: string; port?: number }[] };
  storagePath?: string;
  alarmRoutes?: AlarmRoute[];
  /** SMTP-Verbindungen (aus E-Mail-Routen extrahiert, für Fallback) */
  smtpHosts?: SmtpConfig[];
}

async function getConfigDoc(): Promise<ConfigDoc> {
  const db = getCouchDb();
  try {
    return (await db.get(CONFIG_DOC_ID)) as unknown as ConfigDoc;
  } catch (err: unknown) {
    const e = err as { statusCode?: number };
    if (e?.statusCode === 404) return { _id: CONFIG_DOC_ID };
    throw err;
  }
}

async function saveConfigDoc(doc: ConfigDoc): Promise<void> {
  const db = getCouchDb();
  await db.insert(doc as unknown as Record<string, unknown>);
}

/** Gibt die Alarmrouten als Liste (id, name) zurück – für Auswahl im Frontend. */
export async function getAlarmRoutesForSelection(): Promise<{ id: string; name: string }[]> {
  const doc = await getConfigDoc();
  return (doc.alarmRoutes ?? []).map((r) => ({ id: r.id, name: r.name }));
}

export async function registerConfigRoutes(app: FastifyInstance, apiPrefix: string) {
  const base = `${apiPrefix}/config`;
  const adminOnly = [app.requireAuth, app.requireRole('admin')];

  app.get(`${base}`, { preHandler: adminOnly }, async (_request, reply) => {
    const doc = await getConfigDoc();
    let connections = doc.connections ?? [];
    if (connections.length === 0 && doc.maria?.host) {
      connections = [
        {
          id: 'mariadb-default',
          name: 'MariaDB (Temperaturdaten)',
          type: 'mariadb' as DbConnectionType,
          status: 'unknown' as const,
          params: {
            host: doc.maria.host,
            port: doc.maria.port ?? 3306,
            user: doc.maria.user,
            database: doc.maria.database,
          },
        },
      ];
    }
    const cfg: Record<string, unknown> = {
      maria: doc.maria ?? null,
      connections,
      channels: doc.channels ?? [],
      mqtt: doc.mqtt ?? null,
      printers: doc.printers ?? { list: [] },
      storagePath: doc.storagePath ?? null,
      alarmRoutes: doc.alarmRoutes ?? [],
      smtpHosts: doc.smtpHosts ?? [],
    };
    return reply.send(cfg);
  });

  app.put(`${base}/maria`, {
    preHandler: adminOnly,
    schema: {
      body: {
        type: 'object',
        properties: {
          host: { type: 'string' },
          port: { type: 'number' },
          user: { type: 'string' },
          database: { type: 'string' },
        },
      },
    },
  }, async (request, reply) => {
    const doc = await getConfigDoc();
    doc.maria = request.body as ConfigDoc['maria'];
    await saveConfigDoc(doc);
    return reply.send({ maria: doc.maria });
  });

  app.put(`${base}/connections`, {
    preHandler: adminOnly,
    schema: {
      body: {
        type: 'object',
        required: ['list'],
        properties: {
          list: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'name', 'type', 'params'],
              properties: {
                id: { type: 'string' },
                name: { type: 'string' },
                type: { type: 'string', enum: ['mariadb', 'mysql', 'postgresql', 'couchdb', 'mongodb', 'json', 'xml', 'excel'] },
                status: { type: 'string', enum: ['ok', 'error', 'unknown'] },
                statusMessage: { type: 'string' },
                params: { type: 'object' },
              },
            },
          },
        },
      },
    },
  }, async (request, reply) => {
    const doc = await getConfigDoc();
    const body = request.body as { list: DbConnection[] };
    doc.connections = body.list ?? [];
    await saveConfigDoc(doc);
    return reply.send({ connections: doc.connections });
  });

  app.put(`${base}/channels`, {
    preHandler: adminOnly,
    schema: {
      body: {
        type: 'object',
        required: ['list'],
        properties: {
          list: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'name', 'connectionId', 'acquisitionType'],
              properties: {
                id: { type: 'string' },
                name: { type: 'string' },
                connectionId: { type: 'string' },
                acquisitionType: { type: 'string', enum: ['table_per_channel', 'single_row_per_channel', 'document_per_channel'] },
                status: { type: 'string', enum: ['ok', 'error', 'unknown'] },
                statusMessage: { type: 'string' },
                tableName: { type: 'string' },
                timestampColumn: { type: 'string' },
                valueColumn: { type: 'string' },
                offset: { type: 'number' },
              },
            },
          },
        },
      },
    },
  }, async (request, reply) => {
    const doc = await getConfigDoc();
    const body = request.body as { list: DataChannel[] };
    doc.channels = body.list ?? [];
    await saveConfigDoc(doc);
    return reply.send({ channels: doc.channels });
  });

  app.get<{ Params: { connectionId: string } }>(`${base}/connections/:connectionId/tables`, {
    preHandler: adminOnly,
    schema: { params: { type: 'object', required: ['connectionId'], properties: { connectionId: { type: 'string' } } } },
  }, async (request, reply) => {
    const { getTablesForConnection } = await import('../services/connectionMeta.js');
    const tables = await getTablesForConnection(request.params.connectionId);
    return reply.send({ tables });
  });

  app.get<{ Params: { channelId: string } }>(`${base}/channels/:channelId/battery-value`, {
    preHandler: adminOnly,
    schema: { params: { type: 'object', required: ['channelId'], properties: { channelId: { type: 'string' } } } },
  }, async (request, reply) => {
    const { getBatteryValueFromChannel } = await import('../services/connectionMeta.js');
    const value = await getBatteryValueFromChannel(request.params.channelId);
    return reply.send({ value: value ?? null });
  });

  app.get<{ Params: { channelId: string } }>(`${base}/channels/:channelId/last-value`, {
    preHandler: adminOnly,
    schema: { params: { type: 'object', required: ['channelId'], properties: { channelId: { type: 'string' } } } },
  }, async (request, reply) => {
    const { getLastChannelValue } = await import('../services/connectionMeta.js');
    const value = await getLastChannelValue(request.params.channelId);
    return reply.send({ value: value ?? null });
  });

  app.get<{ Params: { channelId: string } }>(`${base}/channels/:channelId/last-timestamp`, {
    preHandler: adminOnly,
    schema: { params: { type: 'object', required: ['channelId'], properties: { channelId: { type: 'string' } } } },
  }, async (request, reply) => {
    const { getLastChannelTimestamp } = await import('../services/connectionMeta.js');
    const timestamp = await getLastChannelTimestamp(request.params.channelId);
    return reply.send({ timestamp: timestamp ?? null });
  });

  app.get<{ Params: { channelId: string } }>(`${base}/channels/:channelId/avg-last-5-days`, {
    preHandler: adminOnly,
    schema: { params: { type: 'object', required: ['channelId'], properties: { channelId: { type: 'string' } } } },
  }, async (request, reply) => {
    const { getAvgLast5Days } = await import('../services/connectionMeta.js');
    const avg = await getAvgLast5Days(request.params.channelId);
    return reply.send({ avg: avg ?? null });
  });

  app.get<{ Params: { channelId: string }; Querystring: { limit?: string } }>(`${base}/channels/:channelId/recent-data`, {
    preHandler: adminOnly,
    schema: {
      params: { type: 'object', required: ['channelId'], properties: { channelId: { type: 'string' } } },
      querystring: { type: 'object', properties: { limit: { type: 'string' } } },
    },
  }, async (request, reply) => {
    const { getRecentChannelData } = await import('../services/connectionMeta.js');
    const limit = Math.min(parseInt(request.query.limit ?? '50', 10) || 50, 200);
    const rows = await getRecentChannelData(request.params.channelId, limit);
    return reply.send({ rows });
  });

  app.get<{ Params: { connectionId: string; tableName: string } }>(`${base}/connections/:connectionId/tables/:tableName/columns`, {
    preHandler: adminOnly,
    schema: {
      params: {
        type: 'object',
        required: ['connectionId', 'tableName'],
        properties: { connectionId: { type: 'string' }, tableName: { type: 'string' } },
      },
    },
  }, async (request, reply) => {
    const { getColumnsForTable } = await import('../services/connectionMeta.js');
    const columns = await getColumnsForTable(request.params.connectionId, request.params.tableName);
    return reply.send({ columns });
  });

  app.post(`${base}/databases/test`, {
    preHandler: adminOnly,
    schema: {
      body: {
        type: 'object',
        required: ['type'],
        properties: {
          type: { type: 'string', enum: ['mariadb', 'mysql', 'postgresql', 'couchdb', 'mongodb', 'json', 'xml', 'excel'] },
          params: { type: 'object' },
        },
      },
    },
  }, async (request, reply) => {
    const body = request.body as { type: ConnectionType; params?: ConnectionParams };
    const { type, params = {} } = body;
    try {
      const result = await testConnection(type, params);
      return reply.send({ success: result.success, message: result.message });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Test fehlgeschlagen';
      return reply.status(500).send({ success: false, message: msg });
    }
  });

  app.put(`${base}/mqtt`, {
    preHandler: adminOnly,
    schema: {
      body: {
        type: 'object',
        properties: {
          enabled: { type: 'boolean' },
          url: { type: 'string' },
          topicPrefix: { type: 'string' },
        },
      },
    },
  }, async (request, reply) => {
    const doc = await getConfigDoc();
    doc.mqtt = { ...(doc.mqtt ?? {}), ...(request.body as object) } as ConfigDoc['mqtt'];
    await saveConfigDoc(doc);
    return reply.send({ mqtt: doc.mqtt });
  });

  app.post<{ Body: { url: string; topicPrefix?: string } }>(`${base}/mqtt/test`, {
    preHandler: adminOnly,
    schema: {
      body: {
        type: 'object',
        required: ['url'],
        properties: {
          url: { type: 'string' },
          topicPrefix: { type: 'string' },
        },
      },
    },
  }, async (request, reply) => {
    const { url, topicPrefix } = request.body;
    const { testMqttConnection } = await import('../services/mqtt.js');
    try {
      const result = await testMqttConnection({ url, topicPrefix });
      if (result.success) {
        const doc = await getConfigDoc();
        const now = new Date().toISOString();
        const routes = doc.alarmRoutes ?? [];
        let updated = 0;
        for (const r of routes) {
          if (r.type === 'mqtt') {
            r.lastTestedAt = now;
            updated++;
          }
        }
        if (updated > 0) await saveConfigDoc(doc);
        const msg = updated > 0
          ? `Verbindung erfolgreich. ${updated} MQTT-Alarmweg${updated > 1 ? 'e' : ''} als geprüft markiert.`
          : 'Verbindung erfolgreich. Testnachricht gesendet.';
        return reply.send({ success: true, message: msg });
      }
      return reply.status(400).send({ success: false, message: result.error ?? 'Test fehlgeschlagen.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'MQTT-Test fehlgeschlagen.';
      return reply.status(500).send({ success: false, message: msg });
    }
  });

  app.put(`${base}/printers`, {
    preHandler: adminOnly,
    schema: {
      body: {
        type: 'object',
        properties: {
          list: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                address: { type: 'string' },
                port: { type: 'number' },
              },
              required: ['name', 'address'],
            },
          },
        },
      },
    },
  }, async (request, reply) => {
    const doc = await getConfigDoc();
    const body = request.body as { list?: { name: string; address: string; port?: number }[] };
    doc.printers = { list: (body.list ?? []).map((p) => ({ name: p.name, address: sanitizeAddress(p.address) || p.address.trim(), port: p.port ?? 9100 })) };
    await saveConfigDoc(doc);
    return reply.send({ printers: doc.printers });
  });

  app.post(`${base}/printers/test`, {
    preHandler: adminOnly,
    schema: {
      body: {
        type: 'object',
        required: ['address'],
        properties: {
          address: { type: 'string' },
          port: { type: 'number' },
          name: { type: 'string' },
        },
      },
    },
  }, async (request, reply) => {
    const body = request.body as { address: string; port?: number; name?: string };
    const address = body.address.trim();
    const port = body.port ?? 9100;
    const name = body.name ?? 'Testdrucker';
    if (!address) {
      return reply.status(400).send({ error: 'Adresse erforderlich' });
    }
    try {
      const result = await sendTestPage(address, port, name);
      return reply.send({
        success: true,
        message: result.method === 'ipp'
          ? 'Testseite per IPP gesendet. Für diesen Drucker Port auf 631 setzen.'
          : 'Testseite gesendet',
        usedIpp: result.method === 'ipp',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Druck fehlgeschlagen';
      return reply.status(502).send({ error: 'Drucker nicht erreichbar', message: msg });
    }
  });

  app.put(`${base}/alarm-routes`, {
    preHandler: adminOnly,
    schema: {
      body: {
        type: 'object',
        required: ['list'],
        properties: {
          list: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'name', 'type'],
              properties: {
                id: { type: 'string' },
                name: { type: 'string' },
                type: { type: 'string', enum: ['email', 'telegram', 'mqtt', 'safehaccpmobile', 'callmebot'] },
                lastTestedAt: { type: 'string' },
                params: { type: 'object' },
              },
            },
          },
        },
      },
    },
  }, async (request, reply) => {
    const doc = await getConfigDoc();
    const body = request.body as { list: AlarmRoute[] };
    doc.alarmRoutes = body.list ?? [];

    const emailRoutes = (doc.alarmRoutes ?? []).filter((r) => r.type === 'email' && r.params?.smtpHost?.trim());
    const existingKeys = new Set<string>();
    const smtpHosts: SmtpConfig[] = [];
    for (const r of emailRoutes) {
      const p = r.params;
      if (!(p.smtpHost ?? '').trim()) continue;
      const key = smtpKey(p);
      if (key && !existingKeys.has(key)) {
        existingKeys.add(key);
        smtpHosts.push({
          smtpHost: (p.smtpHost ?? '').trim(),
          smtpPort: p.smtpPort ?? 587,
          smtpEncryption: p.smtpEncryption ?? 'starttls',
          smtpUser: p.smtpUser?.trim() || undefined,
          smtpPass: p.smtpPass ?? undefined,
        });
      }
    }
    doc.smtpHosts = smtpHosts;

    await saveConfigDoc(doc);
    return reply.send({ alarmRoutes: doc.alarmRoutes, smtpHosts: doc.smtpHosts });
  });

  app.get<{ Params: { routeId: string } }>(`${base}/alarm-routes/:routeId/messages`, {
    preHandler: adminOnly,
    schema: { params: { type: 'object', required: ['routeId'], properties: { routeId: { type: 'string' } } } },
  }, async (request, reply) => {
    const { getAlarmMessages } = await import('../services/alarmMessageLog.js');
    const messages = await getAlarmMessages(request.params.routeId);
    return reply.send({ messages });
  });

  app.post<{ Params: { routeId: string }; Body: { botToken: string } }>(`${base}/alarm-routes/:routeId/telegram/connect`, {
    preHandler: adminOnly,
    schema: {
      params: { type: 'object', required: ['routeId'], properties: { routeId: { type: 'string' } } },
      body: { type: 'object', required: ['botToken'], properties: { botToken: { type: 'string' } } },
    },
  }, async (request, reply) => {
    const { routeId } = request.params;
    const { botToken } = request.body;
    if (!botToken?.trim()) {
      return reply.status(400).send({ error: 'Bot-Token fehlt' });
    }
    const { createConnectionToken, getBotInfo } = await import('../services/telegramService.js');
    const botInfo = await getBotInfo(botToken.trim());
    if ('error' in botInfo) {
      return reply.status(400).send({ error: botInfo.error });
    }
    const { token, link } = createConnectionToken(routeId);
    const fullLink = `https://t.me/${botInfo.username}?start=${token}`;
    return reply.send({ connectionToken: token, link: fullLink });
  });

  app.get<{ Params: { routeId: string }; Querystring: { token: string } }>(`${base}/alarm-routes/:routeId/telegram/connection-status`, {
    preHandler: adminOnly,
    schema: {
      params: { type: 'object', required: ['routeId'], properties: { routeId: { type: 'string' } } },
      querystring: { type: 'object', required: ['token'], properties: { token: { type: 'string' } } },
    },
  }, async (request, reply) => {
    const { routeId } = request.params;
    const { token } = request.query;
    if (!token) {
      return reply.status(400).send({ error: 'Token fehlt' });
    }
    const doc = await getConfigDoc();
    const route = (doc.alarmRoutes ?? []).find((r) => r.id === routeId);
    if (!route || route.type !== 'telegram' || !route.params.botToken) {
      return reply.status(404).send({ error: 'Telegram-Route nicht gefunden oder Bot-Token fehlt' });
    }
    const {
      getPendingConnection,
      consumeConnectionToken,
      fetchUpdates,
      extractStartToken,
      sendTelegramMessage,
    } = await import('../services/telegramService.js');
    const pending = getPendingConnection(token);
    if (!pending || pending.routeId !== routeId) {
      return reply.send({ connected: false, error: 'Verbindungsanfrage abgelaufen oder ungültig' });
    }
    const { updates } = await fetchUpdates(route.params.botToken);
    for (const u of updates) {
      const startToken = extractStartToken(u.message?.text);
      if (startToken === token && u.message?.chat) {
        consumeConnectionToken(token);
        const chatId = String(u.message.chat.id);
        const chatIds = [...new Set([...(route.params.chatIds ?? []), ...(route.params.chatId ? [route.params.chatId] : []), chatId])];
        route.params.chatIds = chatIds;
        if (route.params.chatId) delete route.params.chatId;
        doc.alarmRoutes = doc.alarmRoutes ?? [];
        await saveConfigDoc(doc);
        const sendResult = await sendTelegramMessage(
          route.params.botToken,
          chatId,
          'SafeHACCP: Telegram erfolgreich verbunden.'
        );
        return reply.send({
          connected: true,
          chatId,
          chatIds,
          testSent: sendResult.success,
        });
      }
    }
    return reply.send({ connected: false });
  });

  app.post<{ Body: { routeId: string } }>(`${base}/alarm-routes/test-telegram`, {
    preHandler: adminOnly,
    schema: {
      body: { type: 'object', required: ['routeId'], properties: { routeId: { type: 'string' } } },
    },
  }, async (request, reply) => {
    const { routeId } = request.body;
    const doc = await getConfigDoc();
    const route = (doc.alarmRoutes ?? []).find((r) => r.id === routeId);
    if (!route || route.type !== 'telegram' || !route.params.botToken) {
      return reply.status(404).send({ success: false, message: 'Telegram-Route nicht gefunden oder Bot-Token fehlt.' });
    }
    const chatIds = [...new Set([...(route.params.chatIds ?? []), ...(route.params.chatId ? [route.params.chatId] : [])])];
    if (chatIds.length === 0) {
      return reply.status(400).send({ success: false, message: 'Keine Chat-ID konfiguriert. Bitte zuerst per Assistent verbinden oder Chat-ID manuell eintragen.' });
    }
    const { sendTelegramMessage } = await import('../services/telegramService.js');
    const { addAlarmMessage } = await import('../services/alarmMessageLog.js');
    const text = 'SafeHACCP: Dies ist eine Testnachricht. Die Telegram-Konfiguration funktioniert korrekt.';
    let ok = 0;
    let lastErr = '';
    for (const cid of chatIds) {
      const res = await sendTelegramMessage(route.params.botToken!, cid, text);
      if (res.success) ok++;
      else lastErr = res.error ?? 'Senden fehlgeschlagen';
    }
    if (ok > 0) {
      await addAlarmMessage({
        routeId,
        sentAt: new Date().toISOString(),
        title: 'SafeHACCP – Telegram-Test',
        message: text,
      });
      route.lastTestedAt = new Date().toISOString();
      await saveConfigDoc(doc);
      return reply.send({ success: true, message: ok === chatIds.length ? 'Testnachricht gesendet.' : `An ${ok} von ${chatIds.length} gesendet.` });
    }
    return reply.status(400).send({ success: false, message: lastErr || 'Senden fehlgeschlagen.' });
  });

  app.post<{ Body: { routeId: string } }>(`${base}/alarm-routes/test-callmebot`, {
    preHandler: adminOnly,
    schema: {
      body: { type: 'object', required: ['routeId'], properties: { routeId: { type: 'string' } } },
    },
  }, async (request, reply) => {
    const { routeId } = request.body;
    const doc = await getConfigDoc();
    const route = (doc.alarmRoutes ?? []).find((r) => r.id === routeId);
    if (!route || route.type !== 'callmebot') {
      return reply.status(404).send({ success: false, message: 'CallMeBot-Route nicht gefunden.' });
    }
    const subType = route.params.callmebotSubType ?? 'whatsapp';
    const params = {
      subType: subType as 'whatsapp' | 'telegram',
      apikey: route.params.callmebotApikey,
      phone: route.params.callmebotPhone,
      user: route.params.callmebotUser,
    };
    if (subType === 'whatsapp' && (!params.phone?.trim() || !params.apikey?.trim())) {
      return reply.status(400).send({ success: false, message: 'Telefonnummer und API-Key erforderlich.' });
    }
    if (subType === 'telegram' && !params.user?.trim()) {
      return reply.status(400).send({ success: false, message: 'Telegram-Benutzername (@username) erforderlich.' });
    }
    const { sendCallMeBotMessage } = await import('../services/callMeBotService.js');
    const { addAlarmMessage } = await import('../services/alarmMessageLog.js');
    const text = 'SafeHACCP: Dies ist eine Testnachricht. Die CallMeBot-Konfiguration funktioniert.';
    const result = await sendCallMeBotMessage(params, text);
    if (result.success) {
      await addAlarmMessage({
        routeId,
        sentAt: new Date().toISOString(),
        title: 'SafeHACCP – CallMeBot-Test',
        message: text,
      });
      route.lastTestedAt = new Date().toISOString();
      await saveConfigDoc(doc);
      return reply.send({ success: true, message: 'Testnachricht gesendet.' });
    }
    return reply.status(400).send({ success: false, message: result.error ?? 'Senden fehlgeschlagen.' });
  });

  app.post(`${base}/alarm-routes/test-email`, {
    preHandler: adminOnly,
    schema: {
      body: {
        type: 'object',
        required: ['to', 'params'],
        properties: {
          routeId: { type: 'string' },
          to: { type: 'string' },
          params: {
            type: 'object',
            properties: {
              smtpHost: { type: 'string' },
              smtpPort: { type: 'number' },
              smtpEncryption: { type: 'string', enum: ['none', 'starttls', 'tls'] },
              smtpUser: { type: 'string' },
              smtpPass: { type: 'string' },
            },
          },
        },
      },
    },
  }, async (request, reply) => {
    const body = request.body as { routeId?: string; to: string; params: { smtpHost?: string; smtpPort?: number; smtpEncryption?: 'none' | 'starttls' | 'tls'; smtpUser?: string; smtpPass?: string } };
    const doc = await getConfigDoc();
    const smtpHosts = doc.smtpHosts ?? [];
    const routeParams = body.params;
    const paramsList: { smtpHost?: string; smtpPort?: number; smtpEncryption?: 'none' | 'starttls' | 'tls'; smtpUser?: string; smtpPass?: string }[] =
      routeParams.smtpHost?.trim()
        ? [{ ...routeParams, smtpPort: routeParams.smtpPort ?? 587, smtpEncryption: routeParams.smtpEncryption ?? 'starttls' }, ...smtpHosts]
        : smtpHosts;
    if (paramsList.length === 0) {
      return reply.status(400).send({ success: false, message: 'Kein SMTP-Host angegeben und keine gespeicherte SMTP-Verbindung vorhanden.' });
    }
    const { sendTestEmailWithFallback } = await import('../services/emailService.js');
    const { addAlarmMessage } = await import('../services/alarmMessageLog.js');
    try {
      const result = await sendTestEmailWithFallback(paramsList, body.to);
      if (result.success) {
        if (body.routeId) {
          await addAlarmMessage({
            routeId: body.routeId,
            sentAt: new Date().toISOString(),
            title: 'SafeHACCP – E-Mail-Test',
            message: 'Dies ist eine Test-E-Mail von SafeHACCP. Die E-Mail-Konfiguration funktioniert korrekt.',
          });
        }
        return reply.send({ success: true, message: result.message });
      }
      return reply.status(400).send({ success: false, message: result.message });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'E-Mail-Versand fehlgeschlagen';
      return reply.status(502).send({ success: false, message: msg });
    }
  });

  app.put(`${base}/storage`, {
    preHandler: adminOnly,
    schema: { body: { type: 'object', properties: { path: { type: 'string' } } } },
  }, async (request, reply) => {
    const doc = await getConfigDoc();
    const body = request.body as { path?: string };
    doc.storagePath = body.path ?? undefined;
    await saveConfigDoc(doc);
    return reply.send({ storagePath: doc.storagePath });
  });
}
