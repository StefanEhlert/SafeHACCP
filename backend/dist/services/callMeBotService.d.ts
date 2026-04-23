export type CallMeBotSubType = 'whatsapp' | 'telegram';
export interface CallMeBotParams {
    subType: CallMeBotSubType;
    apikey?: string;
    phone?: string;
    user?: string;
}
export declare function sendCallMeBotMessage(params: CallMeBotParams, text: string): Promise<{
    success: boolean;
    error?: string;
}>;
//# sourceMappingURL=callMeBotService.d.ts.map