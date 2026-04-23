/**
 * Erzeugt den Inhalt einer Testseite als Plain-Text (für Raw-Druck).
 */
export declare function createTestPageContent(printerName: string, address: string, port: number): Buffer;
/**
 * Erzeugt eine Testseite als PDF (für IPP-Druck).
 */
export declare function createTestPagePdf(printerName: string, address: string, port: number): Promise<Buffer>;
/** Entfernt http(s):// und Trailing-Slash, liefert reine IP/Hostname. */
export declare function sanitizeAddress(addr: string): string;
/**
 * Sendet Daten an einen Netzwerkdrucker per Raw-Socket (Port 9100).
 */
export declare function sendToPrinter(address: string, port: number, data: Buffer): Promise<void>;
/**
 * Sendet eine PDF an einen Drucker per IPP (Port 631).
 */
export declare function sendToPrinterIpp(address: string, port: number, pdfData: Buffer): Promise<void>;
export declare const PRINTER_UNSUPPORTED_MESSAGE: string;
/**
 * Sendet Testseite an Drucker: zuerst Raw (Plain-Text), bei Fehler Fallback auf IPP (PDF).
 * Wirft mit PRINTER_UNSUPPORTED_MESSAGE, wenn beides fehlschlägt.
 */
export declare function sendTestPage(address: string, port: number, printerName: string): Promise<{
    method: 'raw' | 'ipp';
}>;
//# sourceMappingURL=printer.d.ts.map