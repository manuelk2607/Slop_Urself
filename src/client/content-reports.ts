import { copy, systemText, t, type Key } from './language';
import type { ContentReport } from '../security/reports';
const labels: Record<string, Key> = { sexual_exploitation: 'reportExploitation', nonconsensual: 'reportIntimate', graphic_abuse: 'reportAbuse', other: 'reportOther' };
async function request(path: string, data?: object) {
    const response = await fetch(path, { ...(data ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) } : {}), signal: AbortSignal.timeout(15_000) });
    const result = await response.json() as { error?: string; reports?: (ContentReport & { blocked: boolean })[] };
    if (!response.ok) throw new Error(result.error || t('reportsUnavailable'));
    return result;
}
export function reportVideoButton(url: string) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'btn-muted'; copy(button, () => t("reportContent"));
    button.onclick = () => {
        const dialog = document.getElementById('contentReportDialog') as HTMLDialogElement;
        const form = document.getElementById('contentReportForm') as HTMLFormElement;
        const notice = document.getElementById('contentReportNotice')!;
        const submit = form.querySelector('button[type=submit]') as HTMLButtonElement;
        notice.textContent = ''; form.reset(); submit.disabled = false;
        document.getElementById('contentReportCancel')!.onclick = () => dialog.close();
        form.onsubmit = async event => {
            event.preventDefault(); submit.disabled = true;
            try {
                await request('/api/moderation/reports', { url, reason: (document.getElementById('contentReportReason') as HTMLSelectElement).value });
                copy(notice, () => t("reportSaved"));
            } catch (error) { copy(notice, () => error instanceof Error ? systemText(error.message, 'requestFailed') : t("reportFailed")); submit.disabled = false; }
        };
        dialog.showModal(); document.getElementById('contentReportReason')!.focus();
    };
    return button;
}
export async function loadContentReports(container: HTMLElement) {
    container.replaceChildren();
    const { reports = [] } = await request('/api/admin/moderation');
    const heading = document.createElement('h3'); copy(heading, () => t("contentReports")); container.append(heading);
    if (!reports.length) { const empty = document.createElement('p'); copy(empty, () => t("noReports")); container.append(empty); }
    const seen = new Set<string>();
    for (const report of reports) {
        if (seen.has(report.url)) continue; seen.add(report.url);
        const row = document.createElement('p'), label = document.createElement('span');
        copy(label, () => `${report.url.split('/').pop()} · ${t(labels[report.reason] ?? 'ruleViolation')} · ${report.blocked ? t("blocked") : t("reviewPending")} `); row.append(label);
        if (!report.blocked) {
            const review = document.createElement('a'); review.href = report.url; review.target = '_blank'; review.rel = 'noopener noreferrer'; copy(review, () => t("reviewVideo")); row.append(review);
            const block = document.createElement('button'); block.type = 'button'; block.className = 'stats-delete-button'; copy(block, () => t("blockVideo"));
            block.onclick = async () => {
                if (!confirm(t("confirmBlockVideo"))) return;
                block.disabled = true;
                try { await request('/api/admin/moderation/block', { url: report.url, confirmation: report.url }); await loadContentReports(container); }
                catch (error) { copy(label, () => error instanceof Error ? systemText(error.message, 'requestFailed') : t("blockFailed")); block.disabled = false; }
            }; row.append(block);
        }
        container.append(row);
    }
}
