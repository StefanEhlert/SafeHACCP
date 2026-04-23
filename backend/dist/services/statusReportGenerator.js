import { listGeraete } from './geraete.js';
import { getChannelDaily } from './channelDailyAggregator.js';
function pad(s, width) {
    const truncated = s.length > width ? s.slice(0, width - 1) + '…' : s;
    return truncated.padEnd(width);
}
function formatMp(v) {
    if (v == null || Number.isNaN(v))
        return '—';
    return String(Math.round(v * 10) / 10);
}
function formatBattery(v) {
    if (v == null || Number.isNaN(v))
        return '—';
    return `${Math.round(v)}%`;
}
/** MySQL-ähnliche Tabellenzeile mit +-|. */
function buildSeparator(colWidths) {
    return '+' + colWidths.map((w) => '-'.repeat(w + 2)).join('+') + '+';
}
function buildRow(cols, widths) {
    const cells = cols.map((c, i) => ' ' + pad(c, widths[i]) + ' ');
    return '|' + cells.join('|') + '|';
}
/** Generiert die Status-Report-Tabelle im MySQL-Konsolen-Stil für den angegebenen Tag. */
export async function generateStatusReport(dateStr) {
    const geraete = await listGeraete();
    const rows = [];
    for (const g of geraete) {
        const gerat = g.bezeichnung || g.id || '-';
        const soll = g.sollTemp != null ? `${g.sollTemp}°C` : '—';
        let battery = '—';
        let mp1 = '—', mp2 = '—', mp3 = '—', mp4 = '—', mp5 = '—', mp6 = '—', mp7 = '—', mp8 = '—';
        let comment = '';
        let reinigung = '';
        if (g.channelId) {
            const day = await getChannelDaily(g.channelId, dateStr);
            if (day) {
                battery = formatBattery(day.battery);
                mp1 = formatMp(day.mp1);
                mp2 = formatMp(day.mp2);
                mp3 = formatMp(day.mp3);
                mp4 = formatMp(day.mp4);
                mp5 = formatMp(day.mp5);
                mp6 = formatMp(day.mp6);
                mp7 = formatMp(day.mp7);
                mp8 = formatMp(day.mp8);
                comment = day.comment ?? '';
                reinigung = day.reinigung ?? '';
            }
        }
        rows.push({ gerat, battery, soll, mp1, mp2, mp3, mp4, mp5, mp6, mp7, mp8, comment, reinigung });
    }
    if (rows.length === 0) {
        return `SafeHACCP – Tages-Status ${dateStr}\n\nKeine Kühlgeräte konfiguriert.`;
    }
    const colWidths = [18, 8, 7, 5, 5, 5, 5, 5, 5, 5, 5, 12, 14];
    const headers = ['Gerät', 'Batterie', 'Soll', 'MP1', 'MP2', 'MP3', 'MP4', 'MP5', 'MP6', 'MP7', 'MP8', 'Kommentar', 'Reinigung'];
    const lines = [
        `SafeHACCP – Tages-Status ${dateStr}`,
        '',
        buildSeparator(colWidths),
        buildRow(headers, colWidths),
        buildSeparator(colWidths),
    ];
    for (const r of rows) {
        lines.push(buildRow([r.gerat, r.battery, r.soll, r.mp1, r.mp2, r.mp3, r.mp4, r.mp5, r.mp6, r.mp7, r.mp8, r.comment, r.reinigung], colWidths));
    }
    lines.push(buildSeparator(colWidths));
    return lines.join('\n');
}
//# sourceMappingURL=statusReportGenerator.js.map