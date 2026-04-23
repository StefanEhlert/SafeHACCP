import { runFullSync, runIncrementalSync } from './channelDailyAggregator.js';
import { isCouchConfigured } from '../config/couch-config.js';
const INTERVAL_MS = 60 * 60 * 1000; // 1 Stunde
const STATUS_CHECK_MS = 60 * 1000; // jede Minute prüfen, ob 00:10
let intervalId = null;
let statusIntervalId = null;
let lastStatusReportDate = null;
export function startAggregationScheduler() {
    if (!isCouchConfigured())
        return;
    if (intervalId)
        return;
    const runTriggers = () => {
        import('./alarmTriggerService.js')
            .then((m) => m.runAlarmTriggers())
            .catch((err) => {
            console.error('[alarm-trigger] Fehler:', err instanceof Error ? err.message : err);
        });
    };
    const runFull = () => {
        runFullSync()
            .then((results) => {
            const total = results.reduce((a, r) => a + r.aggregated, 0);
            if (total > 0) {
                console.info(`[channel-daily] Vollabgleich: ${total} Tage für ${results.length} Kanäle`);
            }
            runTriggers();
        })
            .catch((err) => {
            console.error('[channel-daily] Vollabgleich Fehler:', err instanceof Error ? err.message : err);
        });
    };
    const runIncremental = () => {
        runIncrementalSync()
            .then((results) => {
            const total = results.reduce((a, r) => a + r.aggregated, 0);
            if (total > 0) {
                console.info(`[channel-daily] Inkrementell: ${total} Tage`);
            }
            runTriggers();
        })
            .catch((err) => {
            console.error('[channel-daily] Inkrementell Fehler:', err instanceof Error ? err.message : err);
        });
    };
    runFull();
    intervalId = setInterval(runIncremental, INTERVAL_MS);
    // Tägliche Status-Meldung um 00:10 für den vergangenen Tag
    const runStatusCheck = () => {
        const now = new Date();
        if (now.getHours() !== 0 || now.getMinutes() !== 10)
            return;
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        const dateStr = yesterday.toISOString().slice(0, 10);
        if (lastStatusReportDate === dateStr)
            return;
        lastStatusReportDate = dateStr;
        import('./alarmMessageSender.js')
            .then((m) => m.sendDailyStatusReport(dateStr))
            .then(() => console.info(`[status-report] Tages-Status für ${dateStr} versendet`))
            .catch((err) => console.error('[status-report] Fehler:', err instanceof Error ? err.message : err));
    };
    runStatusCheck();
    statusIntervalId = setInterval(runStatusCheck, STATUS_CHECK_MS);
}
export function stopAggregationScheduler() {
    if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
    }
    if (statusIntervalId) {
        clearInterval(statusIntervalId);
        statusIntervalId = null;
    }
}
//# sourceMappingURL=aggregationScheduler.js.map