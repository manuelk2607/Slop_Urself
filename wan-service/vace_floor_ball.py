"""Fixed-input VACE comparison. No standalone web endpoint or Hub downloads."""
import argparse
import time
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re

from official import NEGATIVE_PROMPT, verify_snapshot_files

ROOT = Path(__file__).resolve().parent
MODEL = "Wan-AI/Wan2.1-VACE-1.3B-diffusers"
REVISION = "ec4d2cb062b548996b179d493fdd05340de702a1"
PIXEL_HASH = "a437444499bea45ad9f8734c7fcb4b99283c0af2d8c1e0b63823d3e6f4ec1bfe"
FIXTURE_HASH = "cb818c51a3443b5ee2b08bb4cfe88629530b26e33a7d2fd10965dc83fe0ce01d"
PROMPT = (
    "The yellow ball makes two vertical hops, each half a ball diameter high, then rests. The camera stays fixed. "
    "Animate the requested action clearly. Preserve details the request does not change. Use continuous natural "
    "movement unless the request specifies a different effect. Do not add unrelated actions or scene changes."
)
SIZE = (512, 512)
FRAMES = 81
FPS = 16
STEPS = 10
RESERVATION = 120
GUIDANCE = 5.0
GROUND = (0, 24, 52, 80)
APEX = (12, 40)
ANCHOR_PADDING = 1
SEED = 1
REVIEWED_DIGEST = "6214690cc0186c39b3b8ad8ad68fdcdb6f7286d577f0980040db9aafa1da800d"


def _read_fixture(path):
    from PIL import Image

    if isinstance(path, bytes):
        content = path
    else:
        with Path(path).open("rb") as stream:
            content = stream.read(128 * 1024 + 1)
    if len(content) > 128 * 1024 or (not isinstance(path, bytes) and sha256(content).hexdigest() != FIXTURE_HASH):
        raise ValueError("Only the exact reviewed synthetic floor-ball image is supported")
    with Image.open(BytesIO(content)) as image:
        if image.format != "PNG" or image.size != (640, 640):
            raise ValueError("Unexpected floor-ball format")
        if getattr(image, "n_frames", 1) != 1 or sha256(image.convert("RGBA").tobytes()).hexdigest() != PIXEL_HASH:
            raise ValueError("Unexpected comparison pixels")
        return image.convert("RGB").resize(SIZE, Image.Resampling.LANCZOS)


def _lift_ball(image):
    from PIL import Image, ImageChops, ImageDraw

    # This color mask is specific to the fixed, yellow synthetic ball.
    selection = Image.new("L", SIZE)
    selection.putdata([
        255 if red >= 160 and green >= 130 and red - blue >= 52 and green - blue >= 32
        and abs(red - green) <= 68 else 0 for red, green, blue in image.getdata()
    ])
    bounds = selection.getbbox()
    if bounds is None:
        raise ValueError("Reference ball is absent")
    left, top, right, bottom = bounds
    diameter = bottom - top
    lift = round(diameter / 2)
    if not (64 <= diameter <= 224 and 64 <= right - left <= 224 and top > lift):
        raise ValueError("Unexpected reference ball bounds")

    # Ask VACE to regenerate the old contact area. Preserve the environment
    # elsewhere and fix the lifted ball pixels at the two apex frames.
    unknown = Image.new("L", SIZE, 0)
    ImageDraw.Draw(unknown).rectangle((left - 12, top - 8, right + 12, bottom + 16), fill=255)
    frame = Image.composite(Image.new("RGB", SIZE, (128, 128, 128)), image, unknown)
    subject = selection.crop(bounds)
    target = (left, top - lift)
    frame.paste(image.crop(bounds), target, subject)
    preserved = Image.new("L", SIZE, 0)
    preserved.paste(subject, target)
    return frame, ImageChops.subtract(unknown, preserved), lift


def fixture_arguments(path):
    from PIL import Image

    ground = _read_fixture(path)
    apex, apex_mask, lift = _lift_ball(ground)
    empty = Image.new("RGB", SIZE, (128, 128, 128))
    generate = Image.new("L", SIZE, 255)
    preserve = Image.new("L", SIZE, 0)
    frames, masks = [], []
    for frame in range(FRAMES):
        # VACE downsamples 81 masks to 21 temporal samples. A one-frame
        # margin retains the nearest sample even at the start and end.
        if any(abs(frame - anchor) <= ANCHOR_PADDING for anchor in GROUND):
            image, mask = ground, preserve
        elif any(abs(frame - anchor) <= ANCHOR_PADDING for anchor in APEX):
            image, mask = apex, apex_mask
        else:
            image, mask = empty, generate
        frames.append(image)
        masks.append(mask)
    return {
        "video": frames, "mask": masks, "prompt": PROMPT, "negative_prompt": NEGATIVE_PROMPT,
        "num_frames": FRAMES, "width": SIZE[0], "height": SIZE[1], "num_inference_steps": STEPS,
        "guidance_scale": GUIDANCE, "conditioning_scale": 1.0, "output_type": "pil",
    }, lift


def conditioning_digest(args):
    """Fingerprint actual ordered RGB/mask pixels independently of PNG compression."""
    metadata = {k: v for k, v in args.items() if k not in ("video", "mask")}
    metadata.update(model=MODEL, revision=REVISION, seed=SEED, fps=FPS, source=FIXTURE_HASH)
    digest = sha256(json.dumps(metadata, sort_keys=True, separators=(",", ":")).encode())
    if not len(args["video"]) == len(args["mask"]) == FRAMES:
        raise ValueError("Incomplete conditioning")
    for image, mask in zip(args["video"], args["mask"], strict=True):
        if image.mode != "RGB" or mask.mode != "L" or image.size != SIZE or mask.size != SIZE:
            raise ValueError("Unexpected conditioning format")
        digest.update(image.tobytes())
        digest.update(mask.tobytes())
    return digest.hexdigest()


def reviewed_arguments(path):
    args, lift = fixture_arguments(path)
    if conditioning_digest(args) != REVIEWED_DIGEST:
        raise ValueError("Unreviewed VACE conditioning")
    return args, lift


def validate_vace_permit(token, secret, subject, campaign, transport_job, image_digest, prompt, seed, now=None):
    """Only for the separate bounded comparison, before both one-shot claims."""
    from jobs import _signed_body
    from uuid import UUID

    body = _signed_body(token, secret, now)
    if (not isinstance(subject, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,128}", subject)
            or not isinstance(campaign, str) or str(UUID(campaign)) != campaign
            or not re.fullmatch(r"[a-f0-9]{64}", image_digest) or prompt != PROMPT or type(seed) is not int or seed != SEED):
        raise ValueError("Unexpected comparison inputs")
    expected = dict(id=transport_job, campaign=campaign, modelId=MODEL, modelRevision=REVISION,
                    subject=subject, imageSha256=image_digest, pixelSha256=PIXEL_HASH, promptSha256=sha256(PROMPT.encode()).hexdigest(),
                    conditioningSha256=REVIEWED_DIGEST, seed=SEED, steps=STEPS, expiresAt=body["expiresAt"])
    if body != expected or type(body["seed"]) is not int or type(body["steps"]) is not int:
        raise ValueError("Wrong VACE permit scope")
    return body["id"]


def model_lock():
    raw = (ROOT / "vace-model-lock.json").read_bytes()
    if sha256(raw).hexdigest() != "58321bdf6d87992b648a6b697ec700a61f5b84dd17c12b08c59236a13c775442":
        raise ValueError("VACE model inventory changed")
    lock = json.loads(raw)
    if (lock["id"], lock["revision"], lock["declaredLicense"]) != (MODEL, REVISION, "apache-2.0"):
        raise ValueError("Unexpected VACE checkpoint")
    files = lock["files"]
    names = {entry["path"] for entry in files}
    if len(files) != 17 or len(names) != 17:
        raise ValueError("Incomplete VACE artifact inventory")
    for entry in files:
        if not re.fullmatch(r"(?:[a-z_]+/)?[a-z0-9._-]+\.(?:json|safetensors|model)", entry["path"]):
            raise ValueError("Unsafe VACE artifact path")
        if not re.fullmatch(r"[a-f0-9]{64}", entry["sha256"]) or type(entry["bytes"]) is not int or entry["bytes"] <= 0:
            raise ValueError("Incomplete VACE artifact fingerprint")
    return lock


def load_local_model(snapshot, *, device="cpu"):
    """Prepare verified weights at startup, before reserving a ZeroGPU slot."""
    if device not in ("cpu", "cuda"):
        raise ValueError("Unreviewed VACE startup device")
    verified = verify_snapshot_files(snapshot, model_lock())
    import torch
    from diffusers import AutoencoderKLWan, WanVACEPipeline

    options = dict(local_files_only=True, use_safetensors=True, token=False)
    vae = AutoencoderKLWan.from_pretrained(str(verified), subfolder="vae", torch_dtype=torch.float32, **options)
    pipeline = WanVACEPipeline.from_pretrained(str(verified), vae=vae, torch_dtype=torch.bfloat16, **options)
    if type(pipeline.scheduler).__name__ != "UniPCMultistepScheduler" or pipeline.scheduler.config.flow_shift != 3.0:
        raise ValueError("Unexpected VACE scheduler")
    if pipeline.vae is not vae or vae.dtype != torch.float32 or pipeline.transformer.dtype != torch.bfloat16:
        raise ValueError("Unexpected VACE component precision")
    pipeline.vae.enable_tiling()
    pipeline.to(device)
    return pipeline


def encode_frames(frames, output):
    from producer import write_video

    if len(frames) != FRAMES or any(frame.mode != "RGB" or frame.size != SIZE for frame in frames):
        raise ValueError("Incomplete VACE output")
    # Map 16 fps samples onto the existing 24 fps output contract. Preserve
    # the first and last samples and avoid synthesizing any motion in export.
    samples = [frames[(index * 2 + 1) // 3] for index in range(121)]
    write_video(samples, output, 121, 24, expected_size=SIZE)


def run_fixture(pipeline, fixture, output):
    """Called only inside a bounded GPU job after the application's gates."""
    args, _ = reviewed_arguments(fixture)
    encode_frames(infer_conditioned(pipeline, args), output)


def infer_conditioned(pipeline, args, *, runtime_seconds=RESERVATION):
    if runtime_seconds not in (80, RESERVATION):
        raise ValueError("Unexpected VACE reservation")
    deadline = time.monotonic() + runtime_seconds - 15

    def check_time():
        if time.monotonic() >= deadline:
            # ZeroGPU can wrap exceptions before the HTTP adapter sees them.
            print('{"event":"validation_deadline","stage":"denoising"}', flush=True)
            raise TimeoutError("VACE denoising budget exhausted")

    def guard_step(_pipe, _step, _timestep, tensors):
        # GPU kernels are asynchronous. Check completed work, particularly
        # on the last step before Diffusers begins the memory-heavy decode.
        torch.cuda.synchronize()
        check_time()
        return tensors


    if conditioning_digest(args) != REVIEWED_DIGEST:
        raise ValueError("Unreviewed VACE conditioning")
    if pipeline.device.type != "cuda":
        raise ValueError("VACE was not initialized on the approved device")
    import torch

    generator = torch.Generator(device="cuda").manual_seed(SEED)
    check_time()
    batch = pipeline(generator=generator, callback_on_step_end=guard_step, **args).frames
    if len(batch) != 1:
        raise ValueError("Expected exactly one VACE clip")
    return batch[0]


def review_inputs(path, output_directory):
    args, lift = reviewed_arguments(path)
    inventory = model_lock()
    output = Path(output_directory)
    output.mkdir(mode=0o700)
    for index in sorted((*GROUND, *APEX)):
        for field in ("video", "mask"):
            args[field][index].save(output / f"{index:02d}-{field}.png")
    evidence = {
        "conditioningSha256": REVIEWED_DIGEST, "sourceSha256": FIXTURE_HASH, "promptSha256": sha256(PROMPT.encode()).hexdigest(),
        "model": MODEL, "revision": REVISION, "snapshotBytes": sum(entry["bytes"] for entry in inventory["files"]),
        "frames": FRAMES, "fps": FPS, "steps": STEPS, "guidance": GUIDANCE,
        "groundFrames": GROUND, "apexFrames": APEX, "anchorPaddingFrames": ANCHOR_PADDING,
        "liftPixels": lift, "inferenceCalls": 0,
    }
    (output / "conditioning.json").write_text(json.dumps(evidence, indent=2) + "\n")
    return evidence


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Preview the reviewed VACE ball conditioning on CPU")
    parser.add_argument("fixture")
    parser.add_argument("new_output_directory")
    cli = parser.parse_args()
    print(json.dumps(review_inputs(cli.fixture, cli.new_output_directory)))
