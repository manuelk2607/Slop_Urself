import { initialLanguage, t } from './language';
document.documentElement.lang = initialLanguage();
const startupScreen = document.getElementById('screenStartup')!;
const startupStatus = document.getElementById('startupStatus')!;
function startupError(message: string) {
    if (startupScreen.style.display !== 'none') startupStatus.innerText = message;
}
if (location.protocol === 'file:') {
    startupError(t("fileStartup"));
} else {
    window.addEventListener('error', () => startupError(t("loadStartupFailed")), true);
    window.addEventListener('unhandledrejection', () => startupError(t("startupFailed")));
    window.setTimeout(() => startupError(t("startupOffline")), 15_000);
}
