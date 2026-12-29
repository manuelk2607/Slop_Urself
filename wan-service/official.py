"""Explicit official Wan 5B recipe. No hub access, torch or GPU on import."""
import hashlib
import json
import re
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parent
MODEL_ID = "Wan-AI/Wan2.2-TI2V-5B-Diffusers"
MODEL_REVISION = "b8fff7315c768468a5333511427288870b2e9635"
INFERENCE_STEPS = 36
GUIDANCE_SCALE = 6.5
INFERENCE_SCHEDULER = "DPMSolverMultistepScheduler"
CHECKPOINT_FLOW_SHIFT = 5.0
INFERENCE_FLOW_SHIFT = 3.0
INFERENCE_SIZES = {(832, 624): (640, 480), (624, 832): (480, 640), (640, 640): (512, 512)}
NEGATIVE_PROMPT = "blurry, distorted, frozen subject, still image, flickering, extra limbs, deformed face, watermark"


def manifest(path=ROOT / "official-model-lock.json"):
    lock = json.loads(Path(path).read_text())
    if (lock.get("schema"), lock.get("id"), lock.get("revision"), lock.get("declaredLicense"),
            lock.get("pipeline"), lock.get("scheduler"), lock.get("flowShift"), lock.get("frames"),
            lock.get("fps"), lock.get("steps"), lock.get("guidanceScale"), lock.get("gpuSize"), lock.get("maxGpuSeconds")) != (
            1, MODEL_ID, MODEL_REVISION, "apache-2.0", "WanPipeline", "UniPCMultistepScheduler", CHECKPOINT_FLOW_SHIFT, 121, 24, INFERENCE_STEPS, GUIDANCE_SCALE, "large", 120):
        raise ValueError("Official recipe drift")
    if (lock.get("inferencePipeline") != "WanImageToVideoPipeline"
            or lock.get("inferenceScheduler") != INFERENCE_SCHEDULER
            or lock.get("inferenceFlowShift") != INFERENCE_FLOW_SHIFT
            or (lock.get("vaeDtype"), lock.get("denoiserDtype")) != ("float32", "bfloat16")
            or lock.get("negativePrompt") != NEGATIVE_PROMPT
            or lock.get("inferenceSizes") != [list(size) for size in INFERENCE_SIZES.values()]):
        raise ValueError("Unreviewed image inference profile")
    files, names = lock.get("files"), set()
    if not isinstance(files, list) or len(files) != 20:
        raise ValueError("Incomplete official manifest")
    for item in files:
        name = item.get("path", "")
        if not isinstance(name, str) or not name or PurePosixPath(name).is_absolute() or "\\" in name or any(p in ("", ".", "..") for p in name.split("/")):
            raise ValueError("Unsafe artifact path")
        if name in names or not name.endswith((".json", ".safetensors", ".model")):
            raise ValueError("Unreviewed artifact")
        names.add(name)
        if type(item.get("bytes")) is not int or item["bytes"] <= 0 or not re.fullmatch(r"[a-f0-9]{64}", item.get("sha256", "")):
            raise ValueError("Missing hash or size")
    return lock


def verify_snapshot_files(directory, lock):
    candidate = Path(directory)
    if candidate.is_symlink():
        raise ValueError("Symlink snapshot root")
    root = candidate.resolve(strict=True)
    allowed={entry['path'] for entry in lock['files']}
    for item in root.rglob('*'):
        relative=item.relative_to(root).as_posix()
        if item.is_symlink():
            raise ValueError('Symlink snapshot entry')
        # Hub download bookkeeping is not a loader input. Every possible model
        # or component file outside that directory must be in the exact lock.
        if item.is_file() and relative not in allowed and not relative.startswith('.cache/huggingface/'):
            raise ValueError('Unlisted snapshot file could override a locked component')
    for entry in lock["files"]:
        file = root / entry["path"]
        current = file
        while current != root:
            if current.is_symlink():
                raise ValueError("Symlink artifact")
            current = current.parent
        if not file.is_file() or file.stat().st_size != entry["bytes"]:
            raise ValueError("Missing or truncated artifact")
        digest = hashlib.sha256()
        with file.open("rb") as stream:
            for chunk in iter(lambda: stream.read(8 * 1024 * 1024), b""):
                digest.update(chunk)
        if digest.hexdigest() != entry["sha256"]:
            raise ValueError("Artifact drift")
    return root


def verify_directory(directory, lock):
    root = verify_snapshot_files(directory, lock)
    index = json.loads((root / "model_index.json").read_text())
    components = {"scheduler": ["diffusers", "UniPCMultistepScheduler"], "text_encoder": ["transformers", "UMT5EncoderModel"],
        "tokenizer": ["transformers", "T5TokenizerFast"], "transformer": ["diffusers", "WanTransformer3DModel"],
        "transformer_2": [None, None], "vae": ["diffusers", "AutoencoderKLWan"]}
    if index.get("_class_name") != "WanPipeline" or index.get("expand_timesteps") is not True or index.get("boundary_ratio") is not None or any(index.get(k) != v for k,v in components.items()):
        raise ValueError("Pipeline component drift")
    scheduler = json.loads((root / "scheduler/scheduler_config.json").read_text())
    if (scheduler.get("_class_name"), scheduler.get("flow_shift"), scheduler.get("num_train_timesteps"),
            scheduler.get("prediction_type"), scheduler.get("use_flow_sigmas")) != (
            "UniPCMultistepScheduler", CHECKPOINT_FLOW_SHIFT, 1000, "flow_prediction", True):
        raise ValueError("Scheduler drift")
    return root


def parameters(prompt, width, height, seed, steps=INFERENCE_STEPS, duration_seconds=5):
    import unicodedata
    if not isinstance(prompt, str) or not prompt.strip() or len(prompt) > 512 or any(unicodedata.category(c) in ("Cc", "Cf") for c in prompt):
        raise ValueError("Invalid exact prompt")
    if any(type(v) is not int for v in (width, height, seed, steps)) or not 0 <= seed < 2**31 or (width, height) not in INFERENCE_SIZES or steps != INFERENCE_STEPS or type(duration_seconds) not in (int,float) or duration_seconds != 5:
        raise ValueError("Unreviewed generation parameters")
    # Resize only after the uploaded pixels and moderated permit are verified.
    # A smaller latent grid leaves time for more denoising with the same clip length.
    output_width, output_height = INFERENCE_SIZES[(width, height)]
    return {"prompt": prompt, "negative_prompt": NEGATIVE_PROMPT, "width": output_width, "height": output_height,
            "num_frames": 121, "num_inference_steps": INFERENCE_STEPS, "guidance_scale": GUIDANCE_SCALE}


def validate_image_pipeline(pipe):
    # The upstream model_index names the text pipeline even for the shared
    # TI2V weights. Check the actual I2V call before registering a GPU job.
    import inspect
    call = inspect.signature(pipe.__call__)
    if "image" not in call.parameters or pipe.config.expand_timesteps is not True:
        raise ValueError("Image conditioning unavailable")
    call.bind(image=None, output_type="pil", generator=None,
              **parameters("Check invocation.", 640, 640, 1))


def create_inference_scheduler():
    from diffusers import DPMSolverMultistepScheduler
    # Keep the previous DPM++ settings and change only the flow shift.
    # Diffusers recommends lower shift values at these output resolutions.
    return DPMSolverMultistepScheduler(num_train_timesteps=1000, prediction_type="flow_prediction",
        algorithm_type="dpmsolver++", solver_order=2, solver_type="midpoint", use_flow_sigmas=True,
        flow_shift=INFERENCE_FLOW_SHIFT, final_sigmas_type="zero", use_dynamic_shifting=False)


def load_pipeline(directory):
    import os
    if any(os.environ.get(k) for k in ("REPO_ID", "MODEL_ID", "LORA_MODELS")):
        raise ValueError("Runtime model selection forbidden")
    lock = manifest()
    root = verify_directory(directory, lock)
    import torch
    from diffusers import AutoencoderKLWan, WanImageToVideoPipeline
    local_weights = dict(local_files_only=True, use_safetensors=True, low_cpu_mem_usage=True, token=False)
    # Load the VAE directly in float32 so its weights are not first rounded to
    # bfloat16. The same VAE encodes the input image and decodes the final clip.
    vae = AutoencoderKLWan.from_pretrained(str(root), subfolder="vae", torch_dtype=torch.float32, **local_weights)
    scheduler = create_inference_scheduler()
    pipe = WanImageToVideoPipeline.from_pretrained(str(root), vae=vae, scheduler=scheduler,
                                                   torch_dtype=torch.bfloat16, **local_weights)
    validate_image_pipeline(pipe)
    if (pipe.scheduler is not scheduler or type(pipe.scheduler).__name__ != INFERENCE_SCHEDULER
            or scheduler.config.flow_shift != INFERENCE_FLOW_SHIFT):
        raise ValueError("Inference scheduler drift")
    # ZeroGPU CUDA emulation at startup; no dynamically fetched AOTI/LoRA code.
    pipe.to("cuda")
    if pipe.vae is not vae or pipe.vae.dtype != torch.float32 or pipe.transformer.dtype != torch.bfloat16:
        raise ValueError("Inference precision drift")
    pipe.vae.enable_tiling()
    return pipe


def infer(pipe, image, prompt, seed, steps, duration_seconds):
    args = parameters(prompt, *image.size, seed, steps, duration_seconds)
    import torch
    from PIL import Image
    size = (args["width"], args["height"])
    conditioning = image.resize(size, resample=Image.Resampling.LANCZOS)
    frames = pipe(image=conditioning, output_type="pil", generator=torch.Generator(device="cuda").manual_seed(seed), **args).frames[0]
    if len(frames) != 121 or any(frame.size != size for frame in frames):
        raise ValueError("Incomplete generated video")
    return frames
