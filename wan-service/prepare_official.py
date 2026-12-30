"""Explicit public weight preparation, never inside a GPU function.

Startup preparation additionally requires the designated remote Space identity.
The default app does not download anything; no paid storage is requested here.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
from official import manifest,verify_directory
from jobs import validation_window


def prepare(destination):
    _download_locked(destination, manifest(), verify_directory)


def prepare_vace_on_space():
    """Only the fixed private, ephemeral, preparation-only comparison slot."""
    from vace_floor_ball import model_lock, REVIEWED_DIGEST
    from official import verify_snapshot_files

    required = {
        "SYSTEM": "spaces",
        "SPACE_ID": "Manuel2607/SlopUrself-Wan22-GPU-Test",
        "SPACE_HOST": "manuel2607-slopurself-wan22-gpu-test.hf.space",
        "WAN_ENABLE_MODEL_LOADING": "yes",
        "WAN_PREPARE_PUBLIC_WEIGHTS": "yes",
        "WAN_PREPARATION_ONLY": "yes",
        "WAN_VACE_PREPARE_DIGEST": REVIEWED_DIGEST,
    }
    if any(os.environ.get(key) != value for key, value in required.items()):
        raise ValueError("VACE requires the private preparation-only Space")
    destination = Path("/tmp/slop-wan-vace-snapshot")
    _download_locked(destination, model_lock(), verify_snapshot_files)
    return destination


def prepare_vace_comparison():
    from vace_floor_ball import model_lock
    from official import verify_snapshot_files

    required = dict(SYSTEM="spaces", SPACE_ID="Manuel2607/SlopUrself-Wan22-Validated",
                    SPACE_HOST="manuel2607-slopurself-wan22-validated.hf.space",
                    WAN_VALIDATION_ONLY="yes", WAN_ENABLE_MODEL_LOADING="yes", WAN_PREPARE_PUBLIC_WEIGHTS="yes")
    if (any(os.environ.get(key) != value for key, value in required.items())
            or (os.environ.get("WAN_PREPARATION_ONLY") != "yes"
                and (os.environ.get("WAN_PREPARATION_ONLY") != "no" or not validation_window()))):
        raise ValueError("VACE requires the bounded comparison Space")
    destination = Path("/tmp/slop-wan-vace-snapshot")
    _download_locked(destination, model_lock(), verify_snapshot_files)
    return destination


def _download_locked(destination, lock, verify):
    destination=Path(destination)
    if destination.is_symlink():raise ValueError('No snapshot symlinks')
    destination.mkdir(parents=True,exist_ok=True)
    destination=destination.resolve()
    required=sum(item['bytes'] for item in lock['files'])
    # Only complete hash-verified files reduce the remaining download estimate.
    # A corrupt same-size file or symlink cannot disguise insufficient storage.
    existing=0
    for item in lock['files']:
        file=destination/item['path']
        current=file
        while current!=destination:
            if current.is_symlink():raise ValueError('No snapshot symlinks')
            current=current.parent
        if not file.is_file() or file.stat().st_size!=item['bytes']:continue
        digest=hashlib.sha256()
        with file.open('rb') as stream:
            for chunk in iter(lambda:stream.read(8*1024*1024),b''):digest.update(chunk)
        if digest.hexdigest()==item['sha256']:existing+=item['bytes']
    free=shutil.disk_usage(destination).free
    print(json.dumps({'event':'public_snapshot_preflight','requiredBytes':required,
        'verifiedExistingBytes':existing,'freeBytes':free,'reserveBytes':2*1024**3,'gpuCalls':0}),flush=True)
    if free<max(0,required-existing)+2*1024**3:
        raise ValueError('Insufficient free disk for the fixed public snapshot plus 2GiB reserve')
    # local_dir avoids a second full blob cache; no Xet chunk cache is needed.
    os.environ['HF_HUB_DISABLE_XET']='1'
    os.environ['HF_XET_CHUNK_CACHE_SIZE_BYTES']='0'
    from huggingface_hub import snapshot_download
    snapshot_download(repo_id=lock['id'],revision=lock['revision'],local_dir=str(destination),
        allow_patterns=[item['path'] for item in lock['files']],token=False,max_workers=2)
    verify(destination,lock)
    print(json.dumps({'event':'public_snapshot_verified','files':len(lock['files']),
        'bytes':required,'revision':lock['revision'],'gpuCalls':0}),flush=True)


def prepare_on_space(destination):
    if (os.environ.get('SPACE_ID') not in {'Manuel2607/SlopUrself-Wan22-GPU-Test','Manuel2607/SlopUrself-Wan22-Validated'}
            or not re.fullmatch(r'[a-z0-9-]+\.hf\.space',os.environ.get('SPACE_HOST',''))
            or os.environ.get('WAN_ENABLE_MODEL_LOADING')!='yes'
            or os.environ.get('WAN_PREPARE_PUBLIC_WEIGHTS')!='yes'
            or (os.environ.get('WAN_PREPARATION_ONLY')!='yes' and not validation_window())):
        raise ValueError('Remote-only preparation requires the designated Space and explicit preparation-only flags')
    prepare(destination)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--download-public-snapshot',action='store_true',required=True)
    parser.add_argument('--destination',default='models/official')
    args=parser.parse_args()
    prepare(args.destination)


if __name__=='__main__':main()
