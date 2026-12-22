import { AiPendingError, AI_JOB_MAX_AGE_MS, type AiJob } from './generation';
import { ModerationError } from '../security/moderation';
import { VideoSourceExpiredError } from '../storage/archive';

export function archiveRecovery(error: unknown, job?: AiJob, now = Date.now()) {
    if (job?.status === 'complete' && job.videoUrl && now - job.submittedAt < AI_JOB_MAX_AGE_MS
        && !(error instanceof VideoSourceExpiredError)
        && !(error instanceof ModerationError && !error.retryable)) return new AiPendingError(job);
    return error;
}
