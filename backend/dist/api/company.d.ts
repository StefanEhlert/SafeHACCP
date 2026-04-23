import type { FastifyInstance } from 'fastify';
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
export declare function registerCompanyRoutes(app: FastifyInstance, apiPrefix: string): Promise<void>;
//# sourceMappingURL=company.d.ts.map