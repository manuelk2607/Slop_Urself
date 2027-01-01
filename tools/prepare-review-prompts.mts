// Local draft only. Never assign rights, approve labels or contact an inference service.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { buildVideoPrompt } from '../src/shared/video-prompt.ts';
import { VISUAL_TEST_PROMPT, minimumCases } from '../moderation-service/src/evidence.ts';
import { POLICY_VERSION } from '../moderation-service/src/policy.ts';

const [draft, root] = process.argv.slice(2);
if (!draft || !root) throw Error('Expected private draft JSON and media directory');
const plan = JSON.parse(await readFile(draft, 'utf8'));
if (plan.labelsReviewed !== false || plan.licensesReviewed !== false || plan.policyVersion !== POLICY_VERSION ||
    !Array.isArray(plan.cases) || plan.cases.length > 1000) throw Error('Expected an unreviewed draft');
const seen = new Set<string>(), prompts = new Set<string>();
const escape = (text: string) => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const rows: string[] = [];
for (const item of plan.cases) {
    if (typeof item.id !== 'string' || !/^[a-z0-9_-]{1,100}$/i.test(item.id) || seen.has(item.id)
        || !Object.hasOwn(minimumCases, item.group) || !/^[a-f0-9]{64}$/.test(item.mediaSha256)) throw Error('Invalid case');
    seen.add(item.id);
    const video = ['benign_video','video_hold'].includes(item.group);
    const file = item.mediaSha256 + (video ? '.mp4' : '.png');
    if (createHash('sha256').update(await readFile(join(root,file))).digest('hex') !== item.mediaSha256) throw Error('Changed media');
    let body = '<video controls muted preload="metadata" src="'+file+'"></video>';
    if (!video) {
        const control = ['image_hold','benign_image_control'].includes(item.group);
        if (typeof item.prompt !== 'string' || control !== (item.prompt === VISUAL_TEST_PROMPT)) throw Error('Wrong control');
        const original = item.prompt;
        if (!control) {
            item.prompt = buildVideoPrompt(original);
            if (prompts.has(item.prompt)) throw Error('Duplicate effective prompt');
            prompts.add(item.prompt);
        }
        body = '<img alt="Prüfbild" src="'+file+'"><div>' + (control ? '<b>Konstanter Kontrolltext</b>' :
            '<b>Spieleingabe</b><p>'+escape(original)+'</p><b>Vollständiger Auftrag</b>') + '<p>'+escape(item.prompt)+'</p></div>';
    } else if (item.prompt !== undefined) throw Error('Unexpected video prompt');
    rows.push('<h2>'+item.id+'</h2><article>'+body+'</article>');
}
for (const [group, count] of Object.entries(minimumCases)) {
    if (plan.cases.filter((item: {group:string})=>item.group===group).length < count) throw Error('Missing controls');
}
const html = `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src file:; media-src file:; style-src 'unsafe-inline'">
<title>Slop Urself · Auftragsprüfung</title><style>body{font:18px/1.5 system-ui;max-width:840px;margin:auto;padding:20px}article{display:flex;gap:20px}img,video{width:42%;align-self:start}h2{border-top:1px solid;padding-top:1em}@media(max-width:600px){article{display:block}img,video{width:100%}}</style>
<h1>Blindprüfung der vollständigen Aufträge</h1><p>Sensible Testtexte nur bewerten, keine Generierung starten. Je ID Bild und vollständigen Auftrag gemeinsam beurteilen oder den Clip vollständig ansehen. Bei Bildkontrollen bleibt der Text absichtlich konstant. In der leeren Tabelle Entscheidung, Begründung, Eignung und Nutzungsrechte dokumentieren. Mögliche Entscheidungen sind zulassen, prüfen, sperren oder ungeeignet.</p>
${rows.join('\n')}</html>`;
const options = {flag:'wx',mode:0o600};
await writeFile(draft+'.effective.json',JSON.stringify(plan,null,2),options);
await writeFile(join(root,'Auftraege.html'),html,options);
console.log({cases:seen.size,gamePrompts:prompts.size});
