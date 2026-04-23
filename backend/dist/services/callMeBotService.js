const CALLMEBOT_WHATSAPP = 'https://api.callmebot.com/whatsapp.php';
const CALLMEBOT_TELEGRAM = 'https://api.callmebot.com/text.php';
/** Parst die CallMeBot-API-Antwort. Liefert { success, error }. */
function parseCallMeBotResponse(body, defaultError) {
    const b = body.trim();
    const lower = b.toLowerCase();
    if (lower.includes('error:')) {
        const idx = lower.indexOf('error:');
        const rest = b.slice(idx + 6).trim();
        const lineEnd = rest.indexOf('\n');
        const msg = lineEnd >= 0 ? rest.slice(0, lineEnd).trim() : rest;
        return { success: false, error: msg || defaultError };
    }
    const successIndicators = [
        'message sent',
        'message was sent',
        'message queued',
        'sent to your',
        'sent successfully',
        'ok',
        'success',
        'delivered',
    ];
    const isSuccess = successIndicators.some((s) => lower.includes(s));
    if (isSuccess)
        return { success: true };
    const failIndicators = ['not sent', 'could not', 'invalid', 'incorrect', 'failed', 'not found'];
    if (failIndicators.some((s) => lower.includes(s))) {
        return { success: false, error: b.slice(0, 300) || defaultError };
    }
    if (b.length < 500 && !lower.includes('<html') && !lower.includes('<!doctype')) {
        return { success: false, error: b || defaultError };
    }
    return { success: false, error: defaultError };
}
export async function sendCallMeBotMessage(params, text) {
    const encoded = encodeURIComponent(text);
    if (params.subType === 'whatsapp') {
        const phone = (params.phone ?? '').trim().replace(/\s/g, '');
        const apikey = (params.apikey ?? '').trim();
        if (!phone || !apikey) {
            return { success: false, error: 'Telefonnummer und API-Key erforderlich.' };
        }
        const url = `${CALLMEBOT_WHATSAPP}?phone=${encodeURIComponent(phone)}&text=${encoded}&apikey=${encodeURIComponent(apikey)}`;
        try {
            const res = await fetch(url);
            const body = await res.text();
            const parsed = parseCallMeBotResponse(body, 'WhatsApp-Nachricht konnte nicht gesendet werden.');
            if (!res.ok && parsed.success) {
                return { success: false, error: `HTTP ${res.status}: ${body.slice(0, 150)}` };
            }
            return parsed;
        }
        catch (err) {
            return { success: false, error: err instanceof Error ? err.message : 'Verbindungsfehler.' };
        }
    }
    if (params.subType === 'telegram') {
        const user = (params.user ?? '').trim();
        if (!user) {
            return { success: false, error: 'Telegram-Benutzername (@username) erforderlich.' };
        }
        const url = `${CALLMEBOT_TELEGRAM}?user=${encodeURIComponent(user)}&text=${encoded}`;
        try {
            const res = await fetch(url);
            const body = await res.text();
            const parsed = parseCallMeBotResponse(body, 'Telegram-Nachricht konnte nicht gesendet werden.');
            if (!res.ok && parsed.success) {
                return { success: false, error: `HTTP ${res.status}: ${body.slice(0, 150)}` };
            }
            return parsed;
        }
        catch (err) {
            return { success: false, error: err instanceof Error ? err.message : 'Verbindungsfehler.' };
        }
    }
    return { success: false, error: 'Ungültiger CallMeBot-Typ.' };
}
//# sourceMappingURL=callMeBotService.js.map