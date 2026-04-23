import type { FastifyInstance } from 'fastify';
import { getCouchDb } from '../services/couch.js';

const COMPANY_DOC_ID = 'company';

export interface CompanyData {
  name?: string;
  address?: string;
  zip?: string;
  city?: string;
  country?: string;
  phone?: string;
  email?: string;
  vatId?: string;
  logoUrl?: string;
}

export async function registerCompanyRoutes(app: FastifyInstance, apiPrefix: string) {
  const base = `${apiPrefix}/company`;

  app.get(`${base}`, { preHandler: [app.requireAuth] }, async (_request, reply) => {
    try {
      const db = getCouchDb();
      const doc = await db.get(COMPANY_DOC_ID).catch(() => null);
      if (!doc || !('data' in doc)) {
        return reply.send({ data: null });
      }
      const data = (doc as { data?: CompanyData }).data;
      return reply.send({ data: data ?? null });
    } catch (err) {
      app.log?.error?.(err);
      return reply.status(500).send({
        error: 'Failed to load company data',
        message: err instanceof Error ? err.message : 'Unknown error',
      });
    }
  });

  app.put(`${base}`, {
    preHandler: [app.requireAuth, app.requireRole('admin')],
    schema: {
      body: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          address: { type: 'string' },
          zip: { type: 'string' },
          city: { type: 'string' },
          country: { type: 'string' },
          phone: { type: 'string' },
          email: { type: 'string' },
          vatId: { type: 'string' },
          logoUrl: { type: 'string' },
        },
      },
    },
  }, async (request, reply) => {
    const body = request.body as CompanyData;
    try {
      const db = getCouchDb();
      let doc: { _id: string; _rev?: string; data: CompanyData } = {
        _id: COMPANY_DOC_ID,
        data: {},
      };
      try {
        const existing = await db.get(COMPANY_DOC_ID) as { _rev?: string; data?: CompanyData };
        doc._rev = existing._rev;
        doc.data = { ...(existing.data ?? {}), ...body };
      } catch {
        doc.data = { ...body };
      }
      await db.insert(doc);
      return reply.send({ data: doc.data });
    } catch (err) {
      app.log?.error?.(err);
      return reply.status(500).send({
        error: 'Failed to save company data',
        message: err instanceof Error ? err.message : 'Unknown error',
      });
    }
  });
}
