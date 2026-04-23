import { createConnection } from 'net';
import ipp from 'ipp';
import PDFDocument from 'pdfkit';
/**
 * Erzeugt den Inhalt einer Testseite als Plain-Text (für Raw-Druck).
 */
export function createTestPageContent(printerName, address, port) {
    const now = new Date().toLocaleString('de-DE', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });
    const text = [
        '',
        '    SafeHACCP - Testseite',
        '    =====================',
        '',
        `    Drucker:  ${printerName}`,
        `    Adresse:  ${address}:${port}`,
        `    Datum:    ${now}`,
        '',
        '    Verbindung erfolgreich.',
        '    Dieser Drucker ist korrekt konfiguriert.',
        '',
        '    Sicher. Sauber. Smart.',
        '',
        '',
    ].join('\n');
    return Buffer.from(text, 'utf-8');
}
/**
 * Erzeugt eine Testseite als PDF (für IPP-Druck).
 */
export function createTestPagePdf(printerName, address, port) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ margin: 40, size: 'A4' });
        const chunks = [];
        doc.on('data', (chunk) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);
        const now = new Date().toLocaleString('de-DE', {
            dateStyle: 'medium',
            timeStyle: 'short',
        });
        doc.fontSize(18).text('SafeHACCP - Testseite', { align: 'center' });
        doc.moveDown();
        doc.fontSize(12)
            .text(`Drucker:  ${printerName}`, { continued: false })
            .text(`Adresse:  ${address}:${port}`)
            .text(`Datum:    ${now}`);
        doc.moveDown();
        doc.text('Verbindung erfolgreich. Dieser Drucker ist korrekt konfiguriert.', { align: 'center' });
        doc.moveDown(2);
        doc.fontSize(10).text('Sicher. Sauber. Smart.', { align: 'center' });
        doc.end();
    });
}
/** Entfernt http(s):// und Trailing-Slash, liefert reine IP/Hostname. */
export function sanitizeAddress(addr) {
    return addr.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '').split('/')[0] || '';
}
/**
 * Sendet Daten an einen Netzwerkdrucker per Raw-Socket (Port 9100).
 */
export async function sendToPrinter(address, port, data) {
    const host = sanitizeAddress(address);
    if (!host)
        throw new Error('Ungültige Druckeradresse');
    return new Promise((resolve, reject) => {
        const socket = createConnection({ host, port }, () => {
            socket.write(data, (err) => {
                socket.end();
                if (err)
                    reject(err);
                else
                    resolve();
            });
        });
        socket.setTimeout(10000);
        socket.on('error', reject);
        socket.on('timeout', () => {
            socket.destroy(new Error('Verbindung zum Drucker Timeout'));
        });
    });
}
/**
 * Sendet eine PDF an einen Drucker per IPP (Port 631).
 */
export async function sendToPrinterIpp(address, port, pdfData) {
    const host = sanitizeAddress(address);
    if (!host)
        throw new Error('Ungültige Druckeradresse');
    const uri = `ipp://${host}:${port}/ipp/printer`;
    return new Promise((resolve, reject) => {
        const printer = new ipp.Printer(uri);
        const msg = {
            'operation-attributes-tag': {
                'requesting-user-name': 'SafeHACCP',
                'job-name': 'Testseite',
                'document-format': 'application/pdf',
            },
            data: pdfData,
        };
        printer.execute('Print-Job', msg, (err) => {
            if (err)
                reject(err);
            else
                resolve();
        });
    });
}
export const PRINTER_UNSUPPORTED_MESSAGE = 'Dieser Drucker unterstützt weder Raw (Port 9100) noch IPP (Port 631). ' +
    'Bitte verwenden Sie die Druckfunktion des Browsers (Strg+P).';
/**
 * Sendet Testseite an Drucker: zuerst Raw (Plain-Text), bei Fehler Fallback auf IPP (PDF).
 * Wirft mit PRINTER_UNSUPPORTED_MESSAGE, wenn beides fehlschlägt.
 */
export async function sendTestPage(address, port, printerName) {
    const textData = createTestPageContent(printerName, address, port);
    try {
        await sendToPrinter(address, port, textData);
        return { method: 'raw' };
    }
    catch {
        try {
            const pdfData = await createTestPagePdf(printerName, address, port);
            await sendToPrinterIpp(address, 631, pdfData);
            return { method: 'ipp' };
        }
        catch {
            throw new Error(PRINTER_UNSUPPORTED_MESSAGE);
        }
    }
}
//# sourceMappingURL=printer.js.map