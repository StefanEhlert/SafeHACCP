import type { FastifyInstance } from 'fastify';

export async function registerHealthRoutes(app: FastifyInstance, apiPrefix: string) {
  app.get(`${apiPrefix}/health`, async (_request, reply) => {
    return reply.send({
      status: 'ok',
      service: 'safehaccp-api',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
    });
  });
}
