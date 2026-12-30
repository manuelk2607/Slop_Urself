"""One-shot producer ledger and signed moderated-input permits; stdlib only."""
import base64
import hashlib
import hmac
import json
import math
import os
from pathlib import Path
import re
import sqlite3
import time
import uuid
import threading
from official import INFERENCE_STEPS, MODEL_ID, MODEL_REVISION

MEDIA_TTL_SECONDS = 900


def prune_upload_cache(upload_root, now=None):
    root = Path(upload_root)
    cutoff = (time.time() if now is None else now) - MEDIA_TTL_SECONDS
    if not root.is_dir():
        return
    for cached in root.iterdir():
        if cached.is_symlink():
            continue
        if re.fullmatch(r'[a-f0-9]{64}', cached.name) and cached.is_dir():
            for path in cached.iterdir():
                _remove_stale_file(path, cutoff)
        elif re.fullmatch(r'tmp[a-z0-9_]{8}', cached.name):
            # Gradio's multipart staging file may survive a process crash.
            _remove_stale_file(cached, cutoff)


def prune_orphan_videos(output_root):
    cutoff = time.time() - MEDIA_TTL_SECONDS
    # Encoding may have written a file before the recorder was updated.
    for path in Path(output_root).glob('*.mp4'):
        if re.fullmatch(r'[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}', path.stem):
            _remove_stale_file(path, cutoff)


def _remove_stale_file(path, cutoff):
    try:
        if not path.is_symlink() and path.is_file() and path.stat().st_mtime < cutoff:
            path.unlink(missing_ok=True)
    except FileNotFoundError:
        pass


def proxy_user_format(payload):
    """Structural diagnostic only; never return a token, principal or IP value."""
    value=payload.get('user')
    if isinstance(value,dict):return 'object'
    if not isinstance(value,str):return 'other'
    if not value:return 'empty'
    if value.lower() in ('anonymous','anon','none','null','guest'):return 'anonymous-label'
    if value.lower() in ('free','pro','enterprise','user','authenticated'):return 'role-label'
    if value.startswith(('hf_','Bearer ')):return 'credential-like'
    if re.fullmatch(r'[a-f0-9]{24}',value):return 'hex-id'
    if re.fullmatch(r'[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}',value):return 'uuid'
    if len(value)<=8192:
        try:
            parsed=json.loads(value)
            if isinstance(parsed,dict):return 'json-object'
            if isinstance(parsed,list):return 'json-array'
        except (ValueError,TypeError):pass
    return 'other-string'


def proxy_actor_relation(payload, subject, username):
    """Finite comparison labels only; diagnostic, never an authorization rule."""
    value=payload.get('user')
    if not isinstance(value,str):return 'non-string'
    if value==subject:return 'exact-subject'
    if value==username:return 'exact-name'
    if isinstance(username,str) and value.casefold()==username.casefold():return 'case-only-name'
    for prefix in ('user:', 'user_', 'user/', 'uid:', 'hf:', 'api:', 'oauth:'):
        if value==prefix+subject:return 'namespaced-subject'
        if value==prefix+username:return 'namespaced-name'
    if subject in value:return 'contains-subject'
    if username and username.casefold() in value.casefold():return 'contains-name'
    return 'opaque-unrelated'


def validate_proxy_token(token,now=None,subject=None,verified_username=None):
    """Reject SDK's explicit missing/error/IP-fallback cases, not a billing proof.

    HF verifies this opaque proxy token when scheduling. We cannot locally
    attest its signature or infer a billing identity from undocumented claims.
    """
    now=time.time() if now is None else now
    if not isinstance(token,str) or len(token)>16384 or not re.fullmatch(r'[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+',token):
        raise ValueError('A personal ZeroGPU proxy token is required; no IP fallback')
    part=token.split('.')[1]
    try:payload=json.loads(base64.urlsafe_b64decode(part+'='*(-len(part)%4)))
    except Exception:raise ValueError('Invalid proxy context; no IP fallback') from None
    if not isinstance(payload,dict) or payload.get('error') or ('exp' in payload and (type(payload['exp']) not in (int,float) or not math.isfinite(payload['exp']) or payload['exp']<=now)):
        raise ValueError('Expired/error proxy context; no IP fallback')
    if subject is not None:
        # Never mistake a matching space-owner/audience/arbitrary nested value
        # for the caller. Unknown actor schemas stay unavailable for review.
        actors=[payload[k] for k in ('sub','userId','user_id') if k in payload]
        user=payload.get('user')
        if isinstance(user,str):
            # Only the caller name freshly returned by HF whoami may map a
            # named user to its verified immutable ID. No supplied game name,
            # owner/audience field or fuzzy match can establish this binding.
            actors.append(subject if isinstance(verified_username,str) and user==verified_username else user)
        if isinstance(user,dict):actors.extend(user[k] for k in ('id','_id') if k in user)
        if not isinstance(subject,str) or not actors or any(v!=subject for v in actors):
            raise ValueError('Proxy context does not identify the verified personal subject')
    return payload



class ProxyObservation:
    """One short read-only comparison. Never used to authorize generation."""

    def __init__(self, secret, now=time.time):
        self.secret = secret.encode()
        self.now = now
        self.lock = threading.Lock()
        self.run = None
        self.samples = []

    def _digest(self, purpose, value):
        return hmac.digest(self.secret, f'zero-gpu-observation-v1:{purpose}:{value}'.encode(), 'sha256')

    def _expire(self, run):
        with self.lock:
            if self.run == run:
                self.run, self.samples = None, []

    def authorize(self, proof):
        match = re.fullmatch(r'([a-f0-9]{32})\.([0-9]{10})\.([0-5])\.([a-f0-9]{64})', proof or '')
        if not match:
            raise ValueError('Observation proof required')
        nonce, expiry, position, signature = match.groups()
        expiry, position = int(expiry), int(position)
        now = self.now()
        if not now < expiry <= now + 180 or not hmac.compare_digest(
            self._digest('permit', f'{nonce}.{expiry}.{position}').hex(), signature
        ):
            raise ValueError('Observation permit rejected')
        return nonce, expiry, position

    def record(self, grant, payload, subject):
        nonce, expiry, position = grant

        def fingerprint(key, value):
            return self._digest(f'{nonce}:{key}', value) if isinstance(value, str) and 0 < len(value) <= 8192 else None

        if (subject is None) != (position in (0, 5)):
            raise ValueError('Unexpected observation account')
        with self.lock:
            now = self.now()
            if expiry <= now:
                raise ValueError('Observation expired')
            if self.run is not None and self.run[1] <= now:
                self.run, self.samples = None, []
            if position == 0 and self.run is None:
                self.run = nonce, expiry
                cleanup = threading.Timer(expiry-now, self._expire, (self.run,))
                cleanup.daemon = True
                cleanup.start()
            if self.run != (nonce, expiry) or position != len(self.samples):
                raise ValueError('Observation is out of order or already consumed')
            self.samples.append((fingerprint('subject', subject), fingerprint('actor', payload.get('user')),
                                 fingerprint('network', payload.get('ip'))))
            if position < 5:
                return {'samples': position + 1, 'gpuCalls': 0}

            subjects, actors, networks = zip(*self.samples)
            # Keep the run barred until expiry while discarding its measurements.
            self.samples = [None] * 6
            personal = actors[1:5]
            anonymous = actors[0], actors[5]
            return {'samples': 6, 'sameNetwork': None not in networks and len(set(networks)) == 1,
                    'personalContextObserved': None not in personal,
                    'anonymousContextObserved': None not in anonymous,
                    'distinctAccounts': subjects[1] == subjects[3] and subjects[2] == subjects[4] and subjects[1] != subjects[2],
                    'personalContextStable': None not in personal and personal[:2] == personal[2:],
                    'accountsUseDifferentContexts': None not in personal and actors[1] != actors[2],
                    'differsFromAnonymous': None not in actors and not set(personal).intersection(anonymous),
                    'billingVerified': False, 'gpuCalls': 0}


def validation_window(now=None):
    """Only the approved public two-account host can enter a finite live window.

    This authorizes model preparation, not a GPU call: the signed input permit
    and durable game claim remain mandatory for every inference.
    """
    now=time.time() if now is None else now
    subjects=os.environ.get('WAN_VALIDATION_SUBJECTS','').split(',')
    expiry=os.environ.get('WAN_VALIDATION_EXPIRES_AT','')
    campaign=os.environ.get('WAN_VALIDATION_CAMPAIGN_ID','')
    try:
        valid_id=str(uuid.UUID(campaign))==campaign
    except (ValueError,AttributeError):return False
    return (os.environ.get('SPACE_ID')=='Manuel2607/SlopUrself-Wan22-Validated'
        and os.environ.get('WAN_VALIDATION_ONLY')=='yes' and valid_id
        and len(subjects)==2 and len(set(subjects))==2
        and all(re.fullmatch(r'[A-Za-z0-9_-]{1,128}',s) for s in subjects)
        and re.fullmatch(r'[0-9]{10}',expiry) is not None and now<int(expiry)<=now+21600)


def _signed_body(token, secret, now):
    now = time.time() if now is None else now
    if not isinstance(secret, str) or len(secret) < 32 or not isinstance(token, str) or len(token) > 4096:
        raise ValueError("Producer authorization required")
    parts = token.split(".")
    if len(parts) != 2 or not re.fullmatch(r"[A-Za-z0-9_-]+", parts[0]) or not re.fullmatch(r"[a-f0-9]{64}", parts[1]):
        raise ValueError("Invalid permit")
    expected = hmac.new(secret.encode(), parts[0].encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, parts[1]):
        raise ValueError("Invalid signature")
    try:
        body = json.loads(base64.urlsafe_b64decode(parts[0] + "=" * (-len(parts[0]) % 4)))
        valid_id = str(uuid.UUID(body["id"])) == body["id"]
    except Exception:
        raise ValueError("Invalid permit body") from None
    if (not valid_id or type(body.get("expiresAt")) is not int or not now < body["expiresAt"] <= now + 300):
        raise ValueError("Invalid or expired job")
    return body


def validate_permit(token, secret, subject, image_digest, prompt, seed, now=None):
    body = _signed_body(token, secret, now)
    if (body.get("modelId") != MODEL_ID or body.get("modelRevision") != MODEL_REVISION
        or not subject or body.get("subject") != subject or body.get("imageSha256") != image_digest
        or body.get("promptSha256") != hashlib.sha256(prompt.encode()).hexdigest()
        or type(body.get("seed")) is not int or body["seed"] != seed or body.get("steps") != INFERENCE_STEPS):
        raise ValueError("Permit scope mismatch")
    return body["id"]


class JobLedger:
    def __init__(self, path):
        if path != ":memory:":
            Path(path).parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        self.db = sqlite3.connect(path, timeout=5, check_same_thread=False)
        self.lock = threading.RLock()
        self.db.execute("CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,subject TEXT NOT NULL,status TEXT NOT NULL,file TEXT,created REAL NOT NULL)")
        self.db.commit()
        if path != ":memory:":
            os.chmod(path, 0o600)

    def reserve(self, job_id, subject):
        # Commit BEFORE entering @spaces.GPU. Reopening or a lost acknowledgement
        # cannot repeat an uncertain allocation. No credentials or media in SQLite.
        with self.lock:
            try:
                self.db.execute("INSERT INTO jobs SELECT ?,?,'reserved',NULL,? WHERE (SELECT count(*) FROM jobs)<10000", (job_id, subject, time.time()))
                if self.db.execute('SELECT changes()').fetchone()[0] != 1:
                    raise ValueError('Job capacity exhausted')
                self.db.commit()
            except sqlite3.IntegrityError:
                self.db.rollback()
                raise ValueError("Job already submitted; no automatic retry") from None

    def complete(self, job_id, subject, file):
        with self.lock:
            changed = self.db.execute("UPDATE jobs SET status='complete',file=? WHERE id=? AND subject=? AND status='reserved'", (str(file),job_id,subject)).rowcount
            self.db.commit()
        if changed != 1:
            raise ValueError("Job fence lost")

    def owns_file(self, file, subject):
        with self.lock:
            return bool(self.db.execute("SELECT 1 FROM jobs WHERE file=? AND subject=? AND status='complete' AND created>?", (str(file),subject,time.time()-MEDIA_TTL_SECONDS)).fetchone())

    def completed_file(self, job_id):
        with self.lock:
            row = self.db.execute("SELECT file FROM jobs WHERE id=? AND status='complete' AND created>?", (job_id,time.time()-MEDIA_TTL_SECONDS)).fetchone()
            return Path(row[0]) if row else None

    def prune(self, output_root):
        root = Path(output_root).resolve()
        with self.lock:
            now = time.time()
            cutoff = now - MEDIA_TTL_SECONDS
            expired = self.db.execute("SELECT id,file FROM jobs WHERE file IS NOT NULL AND created<=?", (cutoff,)).fetchall()
            for job_id, name in expired:
                path = Path(name)
                if path.parent.resolve() == root and path.name == job_id + '.mp4' and not path.is_symlink():
                    path.unlink(missing_ok=True)
                self.db.execute('UPDATE jobs SET file=NULL WHERE id=?', (job_id,))
            # Expired permits cannot reallocate. Retain uncertain one-shot fences
            # much longer than the five-minute signed-permit validity window.
            self.db.execute('DELETE FROM jobs WHERE created<?', (now-86400,))
            self.db.commit()

    def close(self):
        self.db.close()


def media_capability(job_id, expires, secret):
    return hmac.new(secret.encode(), f'video:{job_id}:{expires}'.encode(), hashlib.sha256).hexdigest()


def validate_media_capability(job_id, expires, signature, secret, now=None):
    now = time.time() if now is None else now
    try:
        valid = str(uuid.UUID(job_id)) == job_id and type(expires) is int and now < expires <= now+MEDIA_TTL_SECONDS
    except (ValueError, TypeError):
        valid = False
    return bool(valid and len(secret)>=32 and isinstance(signature,str) and re.fullmatch(r'[a-f0-9]{64}',signature)
        and hmac.compare_digest(media_capability(job_id,expires,secret),signature))
