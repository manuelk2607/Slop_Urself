---
title: Slop Urself Controlled Wan
emoji: 🎬
colorFrom: red
colorTo: pink
sdk: gradio
sdk_version: 6.31.0
python_version: '3.12'
app_file: app.py
hf_oauth: true
hf_oauth_expiration_minutes: 15
---

Controlled official Wan2.2 TI2V5B producer. Default startup is CPU-only and
unready. It does not download weights or allocate a GPU automatically.

This motion-quality candidate fixes the code, weights, DPM++ midpoint
scheduler, guidance 6.5, 36 steps, 121 frames at 24 fps and the allowed sizes.
Only the number of inference steps differs from the 28-step floor-ball run.
Motion quality and ZeroGPU runtime require a separately approved live test.
The image encoder and video decoder share a float32 VAE. The denoiser uses bfloat16.
The large ZeroGPU admission check requests up to 120 seconds of free quota.
Actual duration and billed usage can differ.
Requests require the caller's own HF identity and a signed moderated-input permit.
No owner inference token, alternate model, LoRA or paid hardware fallback.

An explicitly approved remote-only preparation uses WAN_PREPARATION_ONLY=yes,
WAN_PREPARE_PUBLIC_WEIGHTS=yes and WAN_ENABLE_MODEL_LOADING=yes. It checks the
designated SPACE_ID and free disk (34.2GB plus reserve), downloads only the fixed
public snapshot into this Space's ephemeral filesystem, verifies every hash and
initializes the native pipeline. ZeroGPU requires a registered GPU function at
startup; preparation keeps that private function disconnected from every API
and queue path and rejects generation before any invocation. Registration alone
does not request GPU allocation.
No model weights are downloaded onto the operator's computer. No storage bucket
or paid hardware is requested. Insufficient disk fails before the download.
GET /healthz reports initialization separately from generation availability.

Inference still requires qualified input/output moderation, confirmed personal
quota isolation, controlled runtime and separately scoped inference approval.
The game release gate remains independently blocked until acceptance; model
initialization is not a moderation, billing or inference qualification.

The inactive producer refuses multipart uploads before parsing or storing an
image, including while its model is loaded in preparation mode. During a live
window an upload also needs the same verified personal ZeroGPU context as the
job. Use separate dedicated directories for Gradio uploads and private videos.
The producer checks both directories at startup and once a minute for media
past its 15-minute retention limit, including abandoned uploads and untracked
encoded files. Uploaded inputs are removed earlier once a valid job consumes
them. The retention checks do not reset the replay fence or affect the game's
separate archive. A stopped process resumes cleanup on its next start.

`/healthz` reports the explicit `large` reservation, where `decoratorSeconds`
is the input to the pinned SDK and `quotaSeconds` is its normalized scheduler
request. The approved video window caps the latter at 120 seconds. Hosting
profiles, scheduler defaults and SDK factors that cannot satisfy this cap
keep the video route closed. Readiness does not prove a quota debit.

The clean public validation copy additionally requires exactly two fixed HF
subjects. Inference activation needs a canonical campaign UUID and an explicit
expiry no more than six hours away. Expiry hides readiness and rejects before
GPU allocation. Cold starts may prepare the same verified public snapshot only
inside that finite window; every GPU call still requires the exact input permit
and durable game admission. The ordinary game release remains blocked.

Before allocation the caller must retain the same Gradio LocalContext and a
non-error HF proxy token identifying the verified HF subject. Missing, foreign
or expired context is rejected rather than accepting the SDK's IP fallback.
GET /identity provides an authenticated read-only preflight without disclosing
the proxy token. This structural check is not signature attestation or proof of
actual per-account billing; the separately approved quota measurements remain
mandatory.

On the public validation Space in preparation mode, **Check ZeroGPU context**
uses the native Hub iframe and Gradio OAuth with profile-only permissions.
Open the Space on huggingface.co, sign in through the Space and run the check
once per approved account in separate browser sessions. Share only the redacted
result. The check compares the header Gradio passes to the callback with the
header retained in Gradio and the ZeroGPU scheduler context, then checks the
exact OAuth identity.
It sends no media and neither forwards the header off the Space nor requests
a GPU. Even a match does not measure account usage.

The same preparation-only Space supports an operator-signed quota measurement
with one bodyless CUDA task per approved account. The grant binds the current
Space process, the HTTP method, the personal authorization, the account slot
and a short expiry. A signed GET checks both accounts before any allocation
and returns a bounded reason when a prerequisite fails.
The task is capped at five free ZeroGPU seconds, and a claim cannot be retried
in the same process, even on an unknown result. The operator reads both HF
balances and run counters before and after each allocation. The task accepts
no media or prompt and has no access to the Wan inference function. Its result
does not enable video generation.

The [documented Space-to-Space transport](https://huggingface.co/docs/hub/spaces-api-endpoints#calling-spaces-from-another-space)
uses the `x-ip-token` header from the incoming Gradio request as a header on
the server-side client for the fixed ZeroGPU destination. This producer runs
the check on the destination itself, so no external relay is needed. A token
belongs in the request header, never in the prompt, a URL or diagnostics.
