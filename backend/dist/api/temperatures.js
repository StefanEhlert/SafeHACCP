import { getMariaPool } from '../services/maria.js';
import { getChannelsList, getBatteryValueForChannel, getAvgLast5Days, getRecentChannelData, updateChannelOffset, } from '../services/connectionMeta.js';
import { runFullSync, getChannelDailyRange, getRawDataForDay, updateChannelDaily, } from '../services/channelDailyAggregator.js';
import { listGeraete, createGeraet, updateGeraet, deleteGeraet } from '../services/geraete.js';
import { createTemperatureListPdf } from '../services/temperatureListPdf.js';
import { getAlarmDeviceConfig, saveAlarmDeviceConfig, saveAlarmTexts, } from '../services/alarmDeviceConfig.js';
import { getAlarmRoutesForSelection } from './config.js';
const DEFAULT_TABLE = process.env.MARIA_TEMPERATURE_TABLE ?? 'temperatures';
const REINIGUNG_VALUES = ['MHD-Kontrolle', 'Gereinigt', 'Desinfiziert', 'Generalreinigung'];
export async function registerTemperatureRoutes(app, apiPrefix) {
    const tempAuth = [app.requireAuth, app.requirePermission('temperatures')];
    const tempWrite = [app.requireAuth, app.requirePermission('temperatures'), app.requireRole('admin', 'operator')];
    app.get(`${apiPrefix}/temperatures`, { preHandler: tempAuth }, async (request, reply) => {
        const pool = getMariaPool();
        if (!pool) {
            return reply.status(503).send({
                error: 'MariaDB not configured',
                message: 'Set MARIA_* environment variables or configure in admin UI.',
            });
        }
        const query = request.query;
        const limit = Math.min(parseInt(query.limit ?? '100', 10), 1000);
        try {
            const [rows] = await pool.query(`SELECT * FROM ?? ORDER BY recorded_at DESC LIMIT ?`, [DEFAULT_TABLE, limit]);
            return reply.send({ data: rows });
        }
        catch (err) {
            app.log?.error?.(err);
            return reply.status(500).send({
                error: 'Database error',
                message: err instanceof Error ? err.message : 'Unknown error',
            });
        }
    });
    app.get(`${apiPrefix}/temperatures/channels`, { preHandler: tempAuth }, async (_request, reply) => {
        const channels = await getChannelsList();
        return reply.send({ channels });
    });
    app.get(`${apiPrefix}/temperatures/channels/:channelId/avg-last-5-days`, {
        preHandler: tempAuth,
        schema: { params: { type: 'object', required: ['channelId'], properties: { channelId: { type: 'string' } } } },
    }, async (request, reply) => {
        const avg = await getAvgLast5Days(request.params.channelId);
        return reply.send({ avg: avg ?? null });
    });
    app.get(`${apiPrefix}/temperatures/channels/:channelId/battery-value`, {
        preHandler: tempAuth,
        schema: { params: { type: 'object', required: ['channelId'], properties: { channelId: { type: 'string' } } } },
    }, async (request, reply) => {
        const value = await getBatteryValueForChannel(request.params.channelId);
        return reply.send({ value: value ?? null });
    });
    app.post(`${apiPrefix}/temperatures/aggregate-now`, {
        preHandler: tempWrite,
    }, async (_request, reply) => {
        try {
            const results = await runFullSync();
            return reply.send({
                results: results.map((r) => ({ channelId: r.channelId, channelName: r.channelName, aggregated: r.aggregated, totalInSource: r.totalInSource })),
            });
        }
        catch (err) {
            app.log?.error?.(err);
            return reply.status(500).send({
                error: 'Aggregation fehlgeschlagen',
                message: err instanceof Error ? err.message : 'Unbekannter Fehler',
            });
        }
    });
    app.get(`${apiPrefix}/temperatures/channels/:channelId/daily`, {
        preHandler: tempAuth,
        schema: {
            params: { type: 'object', required: ['channelId'], properties: { channelId: { type: 'string' } } },
            querystring: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' } } },
        },
    }, async (request, reply) => {
        const { channelId } = request.params;
        const { from, to } = request.query;
        const fromStr = from ?? new Date().toISOString().slice(0, 10);
        const toStr = to ?? fromStr;
        const docs = await getChannelDailyRange(channelId, fromStr, toStr);
        return reply.send({ data: docs });
    });
    app.get(`${apiPrefix}/temperatures/channels/:channelId/daily/:date/raw`, {
        preHandler: tempAuth,
        schema: {
            params: { type: 'object', required: ['channelId', 'date'], properties: { channelId: { type: 'string' }, date: { type: 'string' } } },
        },
    }, async (request, reply) => {
        const rawData = await getRawDataForDay(request.params.channelId, request.params.date);
        return reply.send({ rawData });
    });
    app.put(`${apiPrefix}/temperatures/channels/:channelId/daily/:date`, {
        preHandler: tempWrite,
        schema: {
            params: { type: 'object', required: ['channelId', 'date'], properties: { channelId: { type: 'string' }, date: { type: 'string' } } },
            body: {
                type: 'object',
                properties: {
                    comment: { type: 'string' },
                    reinigung: { type: ['string', 'null'], enum: [...REINIGUNG_VALUES, null] },
                },
            },
        },
    }, async (request, reply) => {
        const { channelId, date } = request.params;
        const body = request.body ?? {};
        const update = {};
        if (body.comment !== undefined)
            update.comment = body.comment;
        if (body.reinigung !== undefined)
            update.reinigung = body.reinigung;
        const updated = await updateChannelDaily(channelId, date, update);
        if (!updated)
            return reply.status(404).send({ error: 'Not found', message: 'Keine Tagesdaten für diesen Kanal/Datum' });
        return reply.send(updated);
    });
    app.get(`${apiPrefix}/temperatures/channels/:channelId/recent-data`, {
        preHandler: tempAuth,
        schema: {
            params: { type: 'object', required: ['channelId'], properties: { channelId: { type: 'string' } } },
            querystring: { type: 'object', properties: { limit: { type: 'string' } } },
        },
    }, async (request, reply) => {
        const limit = Math.min(parseInt(request.query.limit ?? '50', 10) || 50, 200);
        const rows = await getRecentChannelData(request.params.channelId, limit);
        return reply.send({ rows });
    });
    app.put(`${apiPrefix}/temperatures/channels/:channelId`, {
        preHandler: tempAuth,
        schema: {
            params: { type: 'object', required: ['channelId'], properties: { channelId: { type: 'string' } } },
            body: {
                type: 'object',
                required: ['offset'],
                properties: { offset: { type: 'number' } },
            },
        },
    }, async (request, reply) => {
        const body = request.body;
        const ok = await updateChannelOffset(request.params.channelId, body.offset);
        if (!ok)
            return reply.status(404).send({ error: 'Not found', message: 'Kanal nicht gefunden' });
        return reply.send({ offset: body.offset });
    });
    app.get(`${apiPrefix}/temperatures/geraete`, { preHandler: tempAuth }, async (_request, reply) => {
        const list = await listGeraete();
        return reply.send({ geraete: list });
    });
    app.get(`${apiPrefix}/temperatures/alarm-setup`, { preHandler: tempAuth }, async (_request, reply) => {
        const [alarmRoutes, alarmDeviceConfig, geraete] = await Promise.all([
            getAlarmRoutesForSelection(),
            getAlarmDeviceConfig(),
            listGeraete(),
        ]);
        return reply.send({
            alarmRoutes,
            alarmDeviceConfig,
            alarmTexts: alarmDeviceConfig.alarmTexts ?? {},
            geraete,
        });
    });
    app.put(`${apiPrefix}/temperatures/alarm-device-config`, {
        preHandler: tempWrite,
        schema: {
            body: {
                type: 'object',
                required: ['allDevices', 'devices'],
                properties: {
                    allDevices: {
                        type: 'object',
                        required: ['warning', 'alarm', 'battery', 'sensorFailure', 'status'],
                        properties: {
                            warning: { type: 'object', required: ['routeIds'], properties: { routeIds: { type: 'array', items: { type: 'string' } } } },
                            alarm: { type: 'object', required: ['routeIds'], properties: { routeIds: { type: 'array', items: { type: 'string' } } } },
                            battery: { type: 'object', required: ['routeIds'], properties: { routeIds: { type: 'array', items: { type: 'string' } } } },
                            sensorFailure: { type: 'object', required: ['routeIds'], properties: { routeIds: { type: 'array', items: { type: 'string' } } } },
                            status: { type: 'object', required: ['routeIds'], properties: { routeIds: { type: 'array', items: { type: 'string' } } } },
                        },
                    },
                    devices: {
                        type: 'object',
                        additionalProperties: {
                            type: 'object',
                            required: ['useTemplate', 'warning', 'alarm', 'battery', 'sensorFailure', 'additionalAlarms'],
                            properties: {
                                useTemplate: { type: 'boolean' },
                                warning: { type: 'object', required: ['routeIds'], properties: { routeIds: { type: 'array', items: { type: 'string' } } } },
                                alarm: { type: 'object', required: ['routeIds'], properties: { routeIds: { type: 'array', items: { type: 'string' } } } },
                                battery: { type: 'object', required: ['routeIds'], properties: { routeIds: { type: 'array', items: { type: 'string' } } } },
                                sensorFailure: { type: 'object', required: ['routeIds'], properties: { routeIds: { type: 'array', items: { type: 'string' } } } },
                                additionalAlarms: {
                                    type: 'array',
                                    items: {
                                        type: 'object',
                                        required: ['id', 'routeIds'],
                                        properties: { id: { type: 'string' }, name: { type: 'string' }, routeIds: { type: 'array', items: { type: 'string' } } },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
    }, async (request, reply) => {
        const body = request.body;
        const saved = await saveAlarmDeviceConfig(body);
        return reply.send(saved);
    });
    app.put(`${apiPrefix}/temperatures/alarm-texts`, {
        preHandler: tempWrite,
        schema: {
            body: {
                type: 'object',
                properties: {
                    warning: { type: 'string' },
                    alarm: { type: 'string' },
                    battery: { type: 'string' },
                    sensorFailure: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const body = request.body;
        const saved = await saveAlarmTexts(body);
        return reply.send(saved);
    });
    app.post(`${apiPrefix}/temperatures/print-lists`, {
        preHandler: tempAuth,
        schema: {
            body: {
                type: 'object',
                required: ['geraetIds', 'vonMonat', 'bisMonat', 'jahr'],
                properties: {
                    geraetIds: { type: 'array', items: { type: 'string' }, minItems: 1 },
                    vonMonat: { type: 'number', minimum: 1, maximum: 12 },
                    bisMonat: { type: 'number', minimum: 1, maximum: 12 },
                    jahr: { type: 'number', minimum: 2000, maximum: 2100 },
                },
            },
        },
    }, async (request, reply) => {
        const body = request.body;
        const user = request.user;
        if (body.vonMonat > body.bisMonat) {
            return reply.status(400).send({
                error: 'Ungültiger Zeitraum',
                message: 'Von Monat darf nicht nach Bis Monat liegen.',
            });
        }
        try {
            const pdfBuffer = await createTemperatureListPdf({ ...body, userName: user?.username });
            const filename = `Temperaturlisten-${body.jahr}-${body.vonMonat}-${body.bisMonat}.pdf`;
            return reply
                .header('Content-Type', 'application/pdf')
                .header('Content-Disposition', `attachment; filename="${filename}"`)
                .send(pdfBuffer);
        }
        catch (err) {
            app.log?.error?.(err);
            return reply.status(500).send({
                error: 'PDF-Generierung fehlgeschlagen',
                message: err instanceof Error ? err.message : 'Unbekannter Fehler',
            });
        }
    });
    app.post(`${apiPrefix}/temperatures/geraete`, {
        preHandler: tempAuth,
        schema: {
            body: {
                type: 'object',
                required: ['bezeichnung', 'standort', 'sollTemp', 'warnTemp', 'alarmTemp', 'tempOffset'],
                properties: {
                    bezeichnung: { type: 'string' },
                    standort: { type: 'string' },
                    channelId: { type: ['string', 'null'] },
                    aktDurchschnitt: { type: ['number', 'null'] },
                    sollTemp: { type: 'number' },
                    warnTemp: { type: 'number' },
                    alarmTemp: { type: 'number' },
                    tempOffset: { type: 'number' },
                },
            },
        },
    }, async (request, reply) => {
        const body = request.body;
        const geraet = await createGeraet(body);
        return reply.status(201).send(geraet);
    });
    app.put(`${apiPrefix}/temperatures/geraete/:id`, {
        preHandler: tempAuth,
        schema: {
            params: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
            body: {
                type: 'object',
                required: ['bezeichnung', 'standort', 'sollTemp', 'warnTemp', 'alarmTemp', 'tempOffset'],
                properties: {
                    bezeichnung: { type: 'string' },
                    standort: { type: 'string' },
                    channelId: { type: ['string', 'null'] },
                    aktDurchschnitt: { type: ['number', 'null'] },
                    sollTemp: { type: 'number' },
                    warnTemp: { type: 'number' },
                    alarmTemp: { type: 'number' },
                    tempOffset: { type: 'number' },
                },
            },
        },
    }, async (request, reply) => {
        const geraet = await updateGeraet(request.params.id, request.body);
        if (!geraet)
            return reply.status(404).send({ error: 'Not found', message: 'Kühlgerät nicht gefunden' });
        return reply.send(geraet);
    });
    app.delete(`${apiPrefix}/temperatures/geraete/:id`, {
        preHandler: tempAuth,
        schema: { params: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } } },
    }, async (request, reply) => {
        const ok = await deleteGeraet(request.params.id);
        if (!ok)
            return reply.status(404).send({ error: 'Not found', message: 'Kühlgerät nicht gefunden' });
        return reply.status(204).send();
    });
}
//# sourceMappingURL=temperatures.js.map