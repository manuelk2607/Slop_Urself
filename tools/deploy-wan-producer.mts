import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import dotenv from 'dotenv';
const repo='Manuel2607/SlopUrself-Wan22-GPU-Test';
if(!process.argv.includes('--upload-paused-space'))throw new Error('Explicit --upload-paused-space and a reviewed package required.');
const index=process.argv.indexOf('--package');if(index<0||!process.argv[index+1])throw new Error('Use --package with the reviewed local package directory.');
const directory=resolve(process.argv[index+1]);if(!directory.startsWith(resolve('.local')+'/wan-producer-package-'))throw new Error('Expected a local deployment package');
const env=dotenv.parse(await readFile(process.env.SLOP_LOCAL_ENV_FILE||'.env.local'));const token=env.HF_DEPLOY_TOKEN;
if(!token)throw new Error('Set a fine-grained HF_DEPLOY_TOKEN scoped only to the designated Space in ignored .env.local. Never post it in chat.');
const permitted=['app.py','official.py','jobs.py','producer.py','prepare_official.py','official-model-lock.json','requirements.txt','pre-requirements.txt','README.md'];
// Reviewed original prototype helpers are preserved, never imported by the new
// endpoint. In particular aoti.py's download helper must remain unreachable.
// Any change to them or any other executable/build input requires fresh review.
const inactiveLegacy:Record<string,string>={
    'vace_floor_ball.py':'34888ff2a23eb5a0422df082d336593d6ba27074a596992754e5dfe5d4cfe850',
    'vace-model-lock.json':'58321bdf6d87992b648a6b697ec700a61f5b84dd17c12b08c59236a13c775442',
    'packages.txt':'6862fa01d6f0bc4c9601c1a0a9d170cb49cf255b25bfc66a02f958fa47be43a2',
    '.gitattributes':'11ad7efa24975ee4b0c3c3a38ed18737f0658a5f75a0a96787b576a78a023361',
    'aoti.py':'92adfd213748f1495a2527042f3c0665b70e515858d62745d5c0138cea2b2102',
    'model/loss.py':'b763359f98e045a808059d0447a02861ee87c5d246a9cdb668cad1e21bf59cf3',
    'model/pytorch_msssim/__init__.py':'5dd27d39466adaf5c2515452dbbd9a3e7ea4b9ec8d3f8d0c5808496d9caf023e',
    'model/warplayer.py':'e8cc55924f8b7aacc9534111154649d1c6ad94465d0a6cde795ab2d906a75f5e'
};
const evidence=JSON.parse(await readFile(resolve(directory,'DEPLOYMENT.json'),'utf8'));
if(evidence.qualified!==false||evidence.defaultModelLoading!==false||Object.keys(evidence.files).sort().join()!==[...permitted].sort().join())throw new Error('Invalid deployment scope');
const contents:Record<string,Buffer>={};
for(const file of permitted){const bytes=await readFile(resolve(directory,file));if(bytes.length>512*1024||createHash('sha256').update(bytes).digest('hex')!==evidence.files[file])throw new Error('Package drift');contents[file]=bytes;}
async function api(path:string,init:RequestInit={}){
    const r=await fetch(`https://huggingface.co/api/spaces/${repo}${path}`,{...init,redirect:'error',headers:{authorization:`Bearer ${token}`,...init.headers},signal:AbortSignal.timeout(30_000)});
    if(!r.ok){await r.body?.cancel();throw new Error(`HF deployment rejected HTTP ${r.status}; no raw provider response logged`);}return r;
}
const metadata=await(await api('')).json() as {sha:string;private?:boolean;runtime?:{stage?:string;hardware?:{current?:string|null;requested?:string|null}};siblings?:{rfilename:string}[]};
if(metadata.runtime?.stage!=='PAUSED'||!/^[a-f0-9]{40}$/.test(metadata.sha))throw new Error('The designated Space must be paused; never resume or select hardware automatically.');
if(metadata.private!==true||[metadata.runtime.hardware?.current,metadata.runtime.hardware?.requested].some(v=>v!=null&&!['cpu-basic','zero-a10g'].includes(v)))throw new Error('Only the existing private free/ZeroGPU Space may be updated.');
const sources:Record<string,string>={'README.md':'SPACE-README.md','requirements.txt':'requirements-space-bootstrap.txt','pre-requirements.txt':'requirements-space.txt'};
for(const file of permitted)if(!contents[file].equals(await readFile(resolve('wan-service',sources[file]||file))))throw new Error('Reviewed source differs from package');
if(metadata.runtime.hardware?.requested!=='zero-a10g'||!metadata.siblings||metadata.siblings.some(f=>!permitted.includes(f.rfilename)&&!Object.hasOwn(inactiveLegacy,f.rfilename)))throw new Error('Unreviewed Space inputs or hardware');
if(!Object.hasOwn(await(await api('/secrets')).json() as object,'WAN_PRODUCER_SECRET'))throw new Error('Expected existing private producer secret');
for(const file of metadata.siblings||[]){
    if(!Object.hasOwn(inactiveLegacy,file.rfilename))continue;
    const r=await fetch(`https://huggingface.co/spaces/${repo}/resolve/${metadata.sha}/${file.rfilename}`,{redirect:'error',headers:{authorization:`Bearer ${token}`},signal:AbortSignal.timeout(15000)});
    if(!r.ok||Number(r.headers.get('content-length'))>100000){await r.body?.cancel();throw new Error('Legacy source review unavailable');}
    const bytes=Buffer.from(await r.arrayBuffer());
    if(bytes.length>100000||createHash('sha256').update(bytes).digest('hex')!==inactiveLegacy[file.rfilename])throw new Error('Retained inactive source drift; no upload');
}
// Preserve the existing producer secret. No local key creation or rotation.
for(const [key,value] of Object.entries({WAN_PREPARATION_ONLY:'yes',WAN_ENABLE_MODEL_LOADING:'no',WAN_PREPARE_PUBLIC_WEIGHTS:'no'})){
    await(await api('/variables',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({key,value})})).body?.cancel();
}
const checked=await(await api('')).json() as typeof metadata;
if(checked.sha!==metadata.sha||checked.private!==true||checked.runtime?.stage!=='PAUSED'||checked.runtime.hardware?.requested!=='zero-a10g')throw new Error('Space changed during staging');
const payload=[{key:'header',value:{summary:'Deploy reviewed disabled official Wan producer',description:`Application source ${evidence.sourceCommit}; CPU/unready only. No weights or GPU activation.`,parentCommit:metadata.sha}},
    ...permitted.map(path=>({key:'file',value:{path,encoding:'base64',content:contents[path].toString('base64')}}))].map(v=>JSON.stringify(v)).join('\n')+'\n';
const commit=await(await api('/commit/main',{method:'POST',headers:{'content-type':'application/x-ndjson'},body:payload})).json() as {commitOid?:string};
if(!commit.commitOid||!/^[a-f0-9]{40}$/.test(commit.commitOid))throw new Error('Deployment acknowledgement incomplete; inspect the Space before any retry.');
const after=await(await api('')).json() as {sha:string;runtime?:{stage?:string}};
if(after.sha!==commit.commitOid)throw new Error('Published source revision not confirmed; no retry.');
console.info(JSON.stringify({space:repo,sourceRevision:commit.commitOid,stage:after.runtime?.stage,modelLoading:false,gpuCalls:0,qualified:false}));
