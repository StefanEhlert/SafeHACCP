import PDFDocument from 'pdfkit';
import { getCouchDb } from './couch.js';
import { listGeraete } from './geraete.js';
import { getChannelDailyRange } from './channelDailyAggregator.js';
const COMPANY_DOC_ID = 'company';
const MONAT_NAMEN = [
    'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
    'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
];
function reinigungToAbbr(v) {
    if (!v)
        return '';
    switch (v) {
        case 'MHD-Kontrolle': return 'MHD';
        case 'Gereinigt': return 'RNG';
        case 'Desinfiziert': return 'DES';
        case 'Generalreinigung': return 'GNR';
        default: return v;
    }
}
async function getCompanyData() {
    try {
        const db = getCouchDb();
        const doc = await db.get(COMPANY_DOC_ID).catch(() => null);
        if (!doc || !('data' in doc))
            return null;
        return doc.data ?? null;
    }
    catch {
        return null;
    }
}
function getDaysInMonth(year, month) {
    return new Date(year, month, 0).getDate();
}
function formatDateDE(day, month, year) {
    const d = String(day).padStart(2, '0');
    const m = String(month).padStart(2, '0');
    return `${d}.${m}.${year}`;
}
function toDateStr(year, month, day) {
    const y = String(year);
    const m = String(month).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${y}-${m}-${d}`;
}
function drawBatteryIcon(doc, x, y, cellW, cellH) {
    const bw = 10;
    const bh = 6;
    const tw = 3;
    const th = 1.5;
    const totalH = th + bh;
    const cx = x + (cellW - bw) / 2;
    const cy = y + (cellH - totalH) / 2;
    doc.save();
    doc.strokeColor('#000').lineWidth(0.5);
    doc.rect(cx + (bw - tw) / 2, cy, tw, th).stroke();
    doc.rect(cx, cy + th, bw, bh).stroke();
    doc.restore();
}
export async function createTemperatureListPdf(options) {
    const { geraetIds, vonMonat, bisMonat, jahr, userName } = options;
    const [company, allGeraete] = await Promise.all([
        getCompanyData(),
        listGeraete(),
    ]);
    const geraete = allGeraete.filter((g) => geraetIds.includes(g.id));
    const geraeteWithChannel = geraete.filter((g) => g.channelId);
    if (geraeteWithChannel.length === 0) {
        throw new Error('Keine Geräte mit Kanal ausgewählt.');
    }
    /** Daten pro Gerät und Monat: channelId -> (month -> Map<dateStr, ChannelDailyDoc>) */
    const dataByDeviceMonth = new Map();
    for (const g of geraeteWithChannel) {
        const byMonth = new Map();
        for (let m = vonMonat; m <= bisMonat; m++) {
            const fromStr = toDateStr(jahr, m, 1);
            const lastDay = getDaysInMonth(jahr, m);
            const toStr = toDateStr(jahr, m, lastDay);
            const docs = await getChannelDailyRange(g.channelId, fromStr, toStr);
            const byDate = new Map();
            for (const d of docs)
                byDate.set(d.date, d);
            byMonth.set(m, byDate);
        }
        dataByDeviceMonth.set(g.id, byMonth);
    }
    const pageWidth = 595;
    const marginRight = 40;
    const marginLeft = 2 * 28.35;
    const contentWidth = pageWidth - marginLeft - marginRight;
    const rowHeight = 18;
    const headerRowHeight = 22;
    const headerTotalHeight = headerRowHeight;
    const messpunkte = 8;
    const dateColW = 52;
    const battColW = 28;
    const sollColW = 42;
    const mpColW = Math.max(10, (contentWidth - dateColW - battColW - sollColW - 90) / messpunkte);
    const commentColW = 110;
    const tableWidth = dateColW + battColW + sollColW + messpunkte * mpColW + commentColW;
    /** 1cm, 3cm, 5cm in PDF-Punkten (1cm ≈ 28.35pt) */
    const CM1 = 28.35;
    const LOGO_WIDTH_PT = 5 * CM1;
    const LOGO_HEIGHT_PT = 3 * CM1;
    const LOGO_TOP = CM1;
    const LOGO_LEFT = marginLeft;
    const LOGO_BOTTOM = LOGO_TOP + LOGO_HEIGHT_PT;
    const TITLE_WIDTH = 280;
    const TITLE_RIGHT = pageWidth - marginRight;
    const TITLE_LEFT = TITLE_RIGHT - TITLE_WIDTH;
    const TITLE_TOP = LOGO_TOP;
    const ADDR_LEFT = LOGO_LEFT + LOGO_WIDTH_PT + 8;
    const ADDR_LINE_HEIGHT = 14;
    const pageHeight = 842;
    const footerHeight = 48; // Reservierter Bereich am Seitenende
    const pageBottom = pageHeight - 40 - footerHeight; // 40pt unterer Rand
    const hasLogo = Boolean(company?.logoUrl?.startsWith('data:') && company.logoUrl.length > 100);
    const createdDate = new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    function drawFooter(d) {
        const footerTop = pageHeight - footerHeight;
        const footerY = footerTop + 8;
        d.save();
        d.strokeColor('#999').lineWidth(0.3);
        d.moveTo(marginLeft, footerTop).lineTo(pageWidth - marginRight, footerTop).stroke();
        d.font('Helvetica').fontSize(8).fillColor('#000');
        const createdText = `Liste erstellt durch ${userName ?? '–'} am: ${createdDate}`;
        d.text(createdText, marginLeft, footerY, { width: contentWidth, align: 'right', lineBreak: false });
        d.restore();
    }
    function drawPageHeader(d, month, monthName, year, device, addrLines) {
        if (hasLogo && company?.logoUrl) {
            try {
                d.image(company.logoUrl, LOGO_LEFT, LOGO_TOP, {
                    fit: [LOGO_WIDTH_PT, LOGO_HEIGHT_PT],
                    valign: 'bottom',
                });
            }
            catch {
                // Logo konnte nicht geladen werden
            }
        }
        d.fontSize(28).text('Temperaturliste', TITLE_LEFT, TITLE_TOP, {
            width: TITLE_WIDTH,
            align: 'right',
        });
        d.fontSize(22).text(`${monthName} ${year}`, TITLE_LEFT, TITLE_TOP + 38, {
            width: TITLE_WIDTH,
            align: 'right',
        });
        d.fontSize(16).text(device.bezeichnung, TITLE_LEFT, TITLE_TOP + 72, {
            width: TITLE_WIDTH,
            align: 'right',
        });
        if (device.standort) {
            d.fontSize(12).text(device.standort, TITLE_LEFT, TITLE_TOP + 94, {
                width: TITLE_WIDTH,
                align: 'right',
            });
        }
        if (addrLines.length > 0) {
            const addrTop = LOGO_BOTTOM - addrLines.length * ADDR_LINE_HEIGHT;
            d.fontSize(11).text(addrLines.join('\n'), ADDR_LEFT, addrTop);
        }
        return Math.max(LOGO_BOTTOM, TITLE_TOP + 115) + 8;
    }
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ margin: 0, size: 'A4', autoFirstPage: false });
        const chunks = [];
        doc.on('data', (chunk) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);
        const addrLines = [];
        if (company?.name)
            addrLines.push(company.name);
        if (company?.address) {
            addrLines.push(company.address.trim().replace(/,/g, ' '));
        }
        if (company?.zip || company?.city) {
            addrLines.push([company?.zip, company?.city].filter(Boolean).join(' '));
        }
        if (company?.country)
            addrLines.push(company.country);
        let isFirstPage = true;
        for (const geraet of geraeteWithChannel) {
            for (let m = vonMonat; m <= bisMonat; m++) {
                const lastDay = getDaysInMonth(jahr, m);
                const docsByDate = dataByDeviceMonth.get(geraet.id)?.get(m) ?? new Map();
                if (!isFirstPage)
                    drawFooter(doc);
                isFirstPage = false;
                doc.addPage({ size: 'A4', margin: 0 });
                let y = drawPageHeader(doc, m, MONAT_NAMEN[m - 1], jahr, geraet, addrLines) + 8;
                doc.lineWidth(0.5);
                let headY = y;
                const drawHeader = () => {
                    doc.font('Helvetica-Bold').fontSize(9);
                    doc.fillColor('#e0e0e0');
                    doc.rect(marginLeft, headY, dateColW, headerTotalHeight).fill();
                    doc.rect(marginLeft + dateColW, headY, battColW, headerTotalHeight).fill();
                    doc.rect(marginLeft + dateColW + battColW, headY, sollColW, headerTotalHeight).fill();
                    let fillX = marginLeft + dateColW + battColW + sollColW;
                    for (let mp = 0; mp < messpunkte; mp++) {
                        doc.rect(fillX, headY, mpColW, headerTotalHeight).fill();
                        fillX += mpColW;
                    }
                    doc.rect(fillX, headY, commentColW, headerTotalHeight).fill();
                    doc.strokeColor('#000');
                    doc.rect(marginLeft, headY, dateColW, headerTotalHeight).stroke();
                    doc.rect(marginLeft + dateColW, headY, battColW, headerTotalHeight).stroke();
                    doc.rect(marginLeft + dateColW + battColW, headY, sollColW, headerTotalHeight).stroke();
                    fillX = marginLeft + dateColW + battColW + sollColW;
                    for (let mp = 0; mp < messpunkte; mp++) {
                        doc.rect(fillX, headY, mpColW, headerTotalHeight).stroke();
                        fillX += mpColW;
                    }
                    doc.rect(fillX, headY, commentColW, headerTotalHeight).stroke();
                    doc.fillColor('#000');
                    doc.text('Datum', marginLeft + 4, headY + 6, { width: dateColW - 8, align: 'center' });
                    drawBatteryIcon(doc, marginLeft + dateColW, headY, battColW, headerTotalHeight);
                    doc.text('SOLL', marginLeft + dateColW + battColW + 2, headY + 6, { width: sollColW - 4, align: 'center' });
                    let tx = marginLeft + dateColW + battColW + sollColW;
                    for (let mp = 1; mp <= messpunkte; mp++) {
                        doc.text(String(mp), tx + 2, headY + 6, { width: mpColW - 4, align: 'center' });
                        tx += mpColW;
                    }
                    doc.text('Kommentar', tx + 2, headY + 6, { width: commentColW - 4, align: 'center' });
                };
                drawHeader();
                y = headY + headerTotalHeight;
                doc.font('Helvetica');
                for (let d = 1; d <= lastDay; d++) {
                    if (y + rowHeight > pageBottom) {
                        drawFooter(doc);
                        doc.addPage({ size: 'A4', margin: 0 });
                        y = drawPageHeader(doc, m, MONAT_NAMEN[m - 1], jahr, geraet, addrLines) + 8;
                        headY = y;
                        drawHeader();
                        y = headY + headerTotalHeight;
                        doc.font('Helvetica');
                    }
                    const dateStr = toDateStr(jahr, m, d);
                    const dayDoc = docsByDate.get(dateStr);
                    const zebra = d % 2 === 0;
                    if (zebra) {
                        doc.rect(marginLeft, y, tableWidth, rowHeight).fill('#f5f5f5');
                    }
                    doc.fillColor('#000').fontSize(8).font('Helvetica');
                    doc.rect(marginLeft, y, dateColW, rowHeight).stroke();
                    doc.text(formatDateDE(d, m, jahr), marginLeft + 4, y + 5, {
                        width: dateColW - 8,
                        align: 'center',
                    });
                    let x = marginLeft + dateColW;
                    doc.rect(x, y, battColW, rowHeight).stroke();
                    const battText = dayDoc?.battery != null ? `${Math.round(dayDoc.battery)}%` : '';
                    doc.text(battText, x + 2, y + 5, { width: battColW - 4, align: 'center' });
                    x += battColW;
                    doc.rect(x, y, sollColW, rowHeight).stroke();
                    doc.text(`${geraet.sollTemp} °C`, x + 2, y + 5, { width: sollColW - 4, align: 'center' });
                    x += sollColW;
                    const mps = dayDoc
                        ? [dayDoc.mp1, dayDoc.mp2, dayDoc.mp3, dayDoc.mp4, dayDoc.mp5, dayDoc.mp6, dayDoc.mp7, dayDoc.mp8]
                        : new Array(messpunkte).fill(null);
                    for (const v of mps) {
                        doc.rect(x, y, mpColW, rowHeight).stroke();
                        const diff = v != null ? v - geraet.sollTemp : 0;
                        if (diff > 2)
                            doc.fillColor('#d32f2f');
                        else if (diff > 1)
                            doc.fillColor('#ed6c02');
                        else
                            doc.fillColor('#000');
                        doc.text(v != null ? v.toFixed(1) : '', x + 2, y + 5, {
                            width: mpColW - 4,
                            align: 'center',
                        });
                        x += mpColW;
                    }
                    doc.fillColor('#000');
                    doc.rect(x, y, commentColW, rowHeight).stroke();
                    const commentRaw = (dayDoc?.comment ?? '').trim();
                    const reinigungAbbr = reinigungToAbbr(dayDoc?.reinigung);
                    const commentText = commentRaw || reinigungAbbr || '';
                    doc.text(commentText.slice(0, 30), x + 2, y + 5, { width: commentColW - 4 });
                    y += rowHeight;
                }
            }
        }
        drawFooter(doc);
        doc.end();
    });
}
//# sourceMappingURL=temperatureListPdf.js.map