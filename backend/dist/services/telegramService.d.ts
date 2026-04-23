interface PendingConnection {
    routeId: string;
    token: string;
    createdAt: number;
}
export declare function createConnectionToken(routeId: string): {
    token: string;
    link: string;
};
export declare function getPendingConnection(token: string): PendingConnection | null;
export declare function consumeConnectionToken(token: string): PendingConnection | null;
export declare function getBotInfo(botToken: string): Promise<{
    username: string;
} | {
    error: string;
}>;
interface TelegramUpdate {
    update_id: number;
    message?: {
        chat: {
            id: number;
        };
        text?: string;
    };
}
export declare function fetchUpdates(botToken: string, offset?: number): Promise<{
    updates: TelegramUpdate[];
    nextOffset: number;
}>;
export declare function extractStartToken(text: string | undefined): string | null;
export declare function sendTelegramMessage(botToken: string, chatId: string, text: string): Promise<{
    success: boolean;
    error?: string;
}>;
export {};
//# sourceMappingURL=telegramService.d.ts.map