export interface SmtpParams {
    smtpHost?: string;
    smtpPort?: number;
    smtpEncryption?: 'none' | 'starttls' | 'tls';
    smtpUser?: string;
    smtpPass?: string;
}
/** Versucht mehrere SMTP-Server nacheinander (Fallback). */
export declare function sendTestEmailWithFallback(paramsList: SmtpParams[], to: string): Promise<{
    success: boolean;
    message?: string;
}>;
export declare function sendAlarmEmail(paramsList: SmtpParams[], to: string, subject: string, text: string): Promise<{
    success: boolean;
    message?: string;
}>;
export declare function sendTestEmail(params: SmtpParams, to: string): Promise<{
    success: boolean;
    message?: string;
}>;
//# sourceMappingURL=emailService.d.ts.map