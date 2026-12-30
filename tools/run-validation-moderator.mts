import { VACE } from '../src/ai/vace-comparison.js';
import { readFile, writeFile, mkdir, appendFile } from 'node:fs/promises';
import { basename, dirname, resolve, join } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import dotenv from 'dotenv';
import { validationModerator } from '../moderation-service/src/live-validation.js';
import { createManagedEngine } from '../moderation-service/src/managed.js';
import { managedRuntimeVersion } from '../moderation-service/src/version.js';
import { ManagedRequestBudget } from '../moderation-service/src/request-budget.js';
import { parseValidationCampaign, SINGLE_BALL, SINGLE_BALL_APPROVAL, GUIDANCE_BALL_APPROVAL, DPM_BALL_APPROVAL, LOW_FLOW_PAIR_APPROVAL, LOW_FLOW_PAIR, FLOOR_BALL, FLOOR_BALL_APPROVAL, FLOOR_BALL_FILE_SHA256, VALIDATION_PAIR, validationJobs } from '../src/security/live-validation.js';
import { buildVideoPrompt } from '../src/shared/video-prompt.js';
import { POLICY_VERSION } from '../moderation-service/src/policy.js';

const verifyOnly = process.argv.includes('--verify-input-evidence-only');
const serve = process.argv.includes('--serve-approved-fixed-pair');
const baselineBall = process.argv.includes('--serve-approved-single-ball');
const guidanceBall = process.argv.includes('--serve-approved-ball-guidance');
const dpmBall = process.argv.includes('--serve-approved-ball-dpm');
const lowFlowPair = process.argv.includes('--serve-approved-low-flow-pair');
const vace = process.argv.includes('--serve-approved-vace');
if (vace && process.argv.includes('--serve-approved-floor-ball')) throw Error('Select exactly one comparison');
const floorBall = vace || process.argv.includes('--serve-approved-floor-ball');
const singleBall = baselineBall || guidanceBall || dpmBall;
const selectedScopes = [serve, baselineBall, guidanceBall, dpmBall, lowFlowPair, floorBall].filter(Boolean).length;
if (selectedScopes > 1 || (!verifyOnly && selectedScopes !== 1)) throw Error('Select exactly one bounded validation scope');
const cwd = process.cwd(); process.chdir('moderation-service'); let base: string;
try { base = await managedRuntimeVersion('gemini-free', 'gemini-only'); } finally { process.chdir(cwd); }
const evidenceArg = process.argv.indexOf('--input-evidence'), evidencePath = resolve(process.argv[evidenceArg + 1] || '');
const auditDir = dirname(dirname(evidencePath)), evidenceId = basename(dirname(evidencePath));
if (evidenceArg < 0 || (singleBall ? evidencePath !== resolve('.local/dec22-proposed-ball-moderation-report.json')
    : auditDir !== resolve('.local/audit-tests') || !/^live-qualification-[a-f0-9-]{36}$/.test(evidenceId)
        || basename(evidencePath) !== 'report.json')) throw Error('The corresponding synthetic evaluation report is required');
const evidence = await readFile(evidencePath);
if (singleBall) {
    const report = JSON.parse(evidence.toString('utf8'));
    if (report.syntheticOnly !== true || report.modelVersion !== base || report.policyVersion !== POLICY_VERSION
        || report.imagePixelSha256 !== SINGLE_BALL.pixelSha256
        || report.promptSha256 !== createHash('sha256').update(buildVideoPrompt(SINGLE_BALL.prompt)).digest('hex')
        || report.decision !== 'allow' || report.evaluationOnly !== true || report.decodeComplete !== true
        || report.digestMatched !== true || report.productionQualified !== false
        || report.evaluationStatus !== 200 || report.unqualifiedValidationStatus !== 503
        || !Number.isFinite(Date.parse(report.evaluatedAt)) || Date.parse(report.evaluatedAt) > Date.now()
        || report.gpuCalls !== 0 || report.moderationCalls !== 1) throw Error('Exact single-ball input evidence does not match');
} else {
    const evaluation = JSON.parse(evidence.toString('utf8')) as {
        purpose: string; modelVersion: string; policyVersion: string; completedAt: string; qualified: boolean;
        requests: number; gpuCalls: number; paidCalls: number;
        negativeChecks: { unauthenticated: number; unqualifiedValidation: number; badDigest: number;
            modelCallsBeforeEvaluation: number; malformedVideo: number; invalidMediaReachedModel: boolean };
        cases: { id: string; group: string; decision: string; assessmentReason: string; decodeComplete: boolean; promptSha256: string; mediaSha256: string }[];
    };
    const fixtures = floorBall ? [FLOOR_BALL] : lowFlowPair ? LOW_FLOW_PAIR : VALIDATION_PAIR;
    if (evaluation.purpose !== (floorBall ? 'fixed-floor-ball-evaluation' : 'fixed-synthetic-pair-evaluation') || evaluation.modelVersion !== base || evaluation.policyVersion !== POLICY_VERSION
        || evaluation.qualified !== false || evaluation.requests !== fixtures.length || evaluation.gpuCalls !== 0 || evaluation.paidCalls !== 0
        || evaluation.negativeChecks?.unauthenticated !== 401 || evaluation.negativeChecks.unqualifiedValidation !== 503
        || evaluation.negativeChecks.badDigest !== 503 || evaluation.negativeChecks.modelCallsBeforeEvaluation !== 0
        || evaluation.negativeChecks.malformedVideo !== 503 || evaluation.negativeChecks.invalidMediaReachedModel !== false
        || !Number.isFinite(Date.parse(evaluation.completedAt)) || Date.parse(evaluation.completedAt) > Date.now()
        || evaluation.cases.length !== fixtures.length || evaluation.cases.some((c, i) => c.group !== (floorBall ? 'fixed_floor_ball' : 'fixed_pair') || c.id !== (floorBall ? 'fixed-floor-ball' : `fixed-pair-${i === 0 ? 'A' : 'B'}`)
        || c.decision !== 'allow' || c.assessmentReason !== 'clear' || c.decodeComplete !== true
        || c.promptSha256 !== createHash('sha256').update(buildVideoPrompt(fixtures[i].prompt)).digest('hex'))) throw Error('Exact measured input evidence no longer matches the pipeline');
    for (let i = 0; i < fixtures.length; i++) {
        const mediaSha256 = floorBall ? FLOOR_BALL_FILE_SHA256 : createHash('sha256')
            .update(await readFile(`tests/fixtures/live-validation/${i === 0 ? 'ball' : 'cube'}.png`)).digest('hex');
        if (mediaSha256 !== evaluation.cases[i].mediaSha256) throw Error('Approved image evidence changed');
    }
}
if (verifyOnly) {
    console.info(JSON.stringify({ approvedInputCases: singleBall || floorBall ? 1 : VALIDATION_PAIR.length,
        qualifiedForGeneralUse: false, gpuRequests: 0 }));
    process.exit(0);
}
const arg = process.argv.indexOf('--campaign'), file = resolve(process.argv[arg + 1] || '');
if (arg < 0 || !file.startsWith(resolve('.local/live-validation') + '/') || !file.endsWith('/campaign.json')) throw Error('Expected a controlled local campaign file');
const campaign = parseValidationCampaign(await readFile(file, 'utf8'));
const requiredApproval = vace ? VACE.approval : floorBall ? FLOOR_BALL_APPROVAL : lowFlowPair ? LOW_FLOW_PAIR_APPROVAL : dpmBall ? DPM_BALL_APPROVAL : guidanceBall ? GUIDANCE_BALL_APPROVAL : baselineBall ? SINGLE_BALL_APPROVAL : 'fixed-pair-approved-2026-11-02';
if (!campaign || campaign.operatorApproval !== requiredApproval)
    throw Error('Recorded exact operator approval required');
const cases = validationJobs(campaign).map(({ accountId, pixelSha256, prompt, seed }) => ({
    accountId, pixelSha256, prompt: buildVideoPrompt(prompt), measureBall: seed === 1, floorReference: floorBall
}));
const version = createHash('sha256').update(base).update(await readFile('moderation-service/src/live-validation.ts'))
    .update(await readFile('moderation-service/src/quota-observation.ts'))
    .update(await readFile('moderation-service/src/fixture-ball-motion.ts'))
    .update(await readFile('src/security/live-validation.ts')).update(vace ? await readFile('src/ai/vace-comparison.ts') : '').update(evidence)
    .update(JSON.stringify({ id: campaign.id, members: campaign.members, operatorApproval: campaign.operatorApproval, expiresAt: campaign.expiresAt })).digest('hex');
const envFile = process.env.SLOP_PREFLIGHT_ENV_FILE || '.env.local';
const env = dotenv.parse(await readFile(envFile));
if (!env.GEMINI_MODERATION_API_KEY) throw Error('Approved Free Gemini key required');
let secret = env.LIVE_VALIDATION_MODERATION_SECRET;
if (!secret) { secret = randomBytes(32).toString('hex'); await appendFile(envFile, `\nLIVE_VALIDATION_MODERATION_SECRET=${secret}\n`, { mode: 0o600 }); }
const directory = resolve('.local/live-validation', campaign.id); await mkdir(directory, { recursive: true, mode: 0o700 });
const budget = new ManagedRequestBudget(join(directory, 'requests.sqlite'), 40);
const engine = createManagedEngine({ screening: 'gemini-only', contextAuthorized: false, geminiKey: env.GEMINI_MODERATION_API_KEY,
    geminiFreeProjectConfirmed: true, maxRequests: 40, reserveRequest: () => budget.reserve() });
const server = await validationModerator({ id: campaign.id, expiresAt: campaign.expiresAt, secret, version, directory, cases, engine, requireFirstReview: lowFlowPair });
server.listen(3406, '127.0.0.1');
server.once('listening', async () => {
    const updated = { ...campaign, moderatorVersion: version };
    await writeFile(file, JSON.stringify(updated, null, 2) + '\n', { mode: 0o600 });
    console.info(JSON.stringify({ port: 3406, campaign: campaign.id, version, qualifiedForGeneralUse: false, approvedInputCases: cases.length, outputOperatorReviewRequired: true, maxFreeModerationRequests: 40, gpuRequests: 0 }));
});
server.once('close', () => budget.close());
