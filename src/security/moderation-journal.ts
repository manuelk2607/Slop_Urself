import { AI_JOB_MAX_AGE_MS } from '../shared/generation';

export const MODERATION_CHECKPOINT_TTL_MS = 360_000;
export interface ModerationCheckpoint { digest: string; id?: string; expiresAt: number; retainUntil?: number; resent?: true }
export interface ModerationJournal {
    load(key: string): Promise<ModerationCheckpoint | undefined>;
    save(key: string, value: ModerationCheckpoint): Promise<void>;
    clear(key: string): Promise<void>;
}
interface Storage { get<T>(key: string): Promise<T | undefined>; put<T>(key: string, value: T): Promise<void> }
type Entries = Record<string, ModerationCheckpoint>;
const retentionDeadline = (entry: ModerationCheckpoint) => entry.retainUntil ?? entry.expiresAt;
function retained(entries: Entries, now = Date.now()): Entries {
    return Object.fromEntries(Object.entries(entries).filter(([, entry]) => retentionDeadline(entry) > now));
}
// Callers serialize mutations in the Services archive queue. No images, prompts,
// tokens, upstream URLs or moderation verdicts are persisted here.
export class StoredModerationJournal implements ModerationJournal {
    constructor(private storage: Storage) {}
    private async entries() { return await this.storage.get<Entries>('moderation-checkpoints') || {}; }
    async load(key: string) { return retained(await this.entries())[key]; }
    async save(key: string, value: ModerationCheckpoint) {
        const now = Date.now();
        if (!/^[a-f0-9]{64}$/.test(key) || !/^[a-f0-9]{64}$/.test(value.digest)
            || (value.id !== undefined && !/^[a-f0-9-]{36}$/.test(value.id))
            || (value.resent !== undefined && value.resent !== true)
            || !Number.isFinite(value.expiresAt) || value.expiresAt <= now || value.expiresAt > now + MODERATION_CHECKPOINT_TTL_MS
            || (value.retainUntil !== undefined && (!Number.isFinite(value.retainUntil)
                || value.retainUntil < value.expiresAt || value.retainUntil > now + AI_JOB_MAX_AGE_MS))) throw new Error('Invalid moderation checkpoint');
        const entries = retained(await this.entries(), now);
        if (!entries[key] && Object.keys(entries).length >= 64) throw new Error('Moderation capacity');
        entries[key] = value; await this.storage.put('moderation-checkpoints', entries);
    }
    async clear(key: string) { const entries = retained(await this.entries()); delete entries[key]; await this.storage.put('moderation-checkpoints', entries); }
    async cleanup() {
        const original = await this.entries(), entries = retained(original);
        const deadlines = Object.values(entries).map(retentionDeadline);
        if (deadlines.length !== Object.keys(original).length) await this.storage.put('moderation-checkpoints', entries);
        return deadlines.length ? Math.min(...deadlines) : undefined;
    }
}
