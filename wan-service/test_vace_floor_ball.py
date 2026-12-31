import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import ANY, Mock, patch

import vace_floor_ball as comparison

try:
    from PIL import Image, ImageDraw
except ImportError:
    Image = None


class VaceContractTest(unittest.TestCase):
    def test_pinned_inventory_and_fail_closed_local_loading(self):
        lock = comparison.model_lock()
        self.assertEqual(lock["revision"], "ec4d2cb062b548996b179d493fdd05340de702a1")
        self.assertEqual(sum(item["bytes"] for item in lock["files"]), 19_037_105_642)
        with TemporaryDirectory() as directory:
            with self.assertRaisesRegex(ValueError, "Missing or truncated artifact"):
                comparison.load_local_model(directory)
            (Path(directory) / "unreviewed.py").write_text("raise AssertionError()")
            with self.assertRaisesRegex(ValueError, "Unlisted snapshot file"):
                comparison.load_local_model(directory)

    def test_output_preserves_anchor_times_and_existing_mp4_contract(self):
        frames = [SimpleNamespace(mode="RGB", size=comparison.SIZE, index=i) for i in range(81)]
        with patch("producer.write_video") as writer:
            comparison.encode_frames(frames, "comparison.mp4")
            (samples, path, count, fps), kwargs = writer.call_args
            self.assertEqual((len(samples), path, count, fps), (121, "comparison.mp4", 121, 24))
            self.assertEqual(kwargs, {"expected_size": (512, 512)})
            self.assertEqual([samples[i].index for i in (0, 18, 36, 60, 78, 120)], [0, 12, 24, 40, 52, 80])
            with self.assertRaisesRegex(ValueError, "Incomplete VACE output"):
                comparison.encode_frames(frames[:-1], "comparison.mp4")
            self.assertEqual(writer.call_count, 1)

    def test_denoising_deadline_prevents_decode(self):
        for stale in (60, 90):
            with self.assertRaisesRegex(ValueError, "Unexpected VACE reservation"):
                comparison.infer_conditioned(None, {}, runtime_seconds=stale)
        for runtime in (80, 120):
            torch = Mock()
            def inference(callback_on_step_end, **kwargs):
                tensors = {"latents": object()}
                self.assertIs(callback_on_step_end(None, 0, None, tensors), tensors)
                callback_on_step_end(None, 9, None, tensors)
                self.fail("decode should not be reached")
            pipeline = Mock(side_effect=inference)
            pipeline.device.type = "cuda"
            with patch.dict(sys.modules, {"torch": torch}), patch.object(
                comparison, "conditioning_digest", return_value=comparison.REVIEWED_DIGEST
            ), patch.object(comparison.time, "monotonic", side_effect=[0, 1, 2, runtime-15]):
                with self.assertRaisesRegex(TimeoutError, "budget exhausted"):
                    comparison.infer_conditioned(pipeline, {}, runtime_seconds=runtime)
            self.assertEqual(torch.cuda.synchronize.call_count, 2)

    def test_inference_has_one_seeded_call_and_rejects_multiple_results(self):
        generator = Mock()
        generator.manual_seed.return_value = generator
        torch = SimpleNamespace(Generator=Mock(return_value=generator))
        pipeline = Mock(return_value=SimpleNamespace(frames=[["one-clip"]]))
        pipeline.device = SimpleNamespace(type="cuda")
        with patch.dict(sys.modules, {"torch": torch}), patch.object(
            comparison, "reviewed_arguments", return_value=({"prompt": comparison.PROMPT, "mask": []}, 76)
        ) as arguments, patch.object(comparison, "conditioning_digest", return_value=comparison.REVIEWED_DIGEST), patch.object(comparison, "encode_frames") as export:
            comparison.run_fixture(pipeline, "reviewed.png", "result.mp4")
            arguments.assert_called_once_with("reviewed.png")
            torch.Generator.assert_called_once_with(device="cuda")
            generator.manual_seed.assert_called_once_with(1)
            pipeline.to.assert_not_called()
            pipeline.assert_called_once_with(generator=generator, callback_on_step_end=ANY, prompt=comparison.PROMPT, mask=[])
            export.assert_called_once_with(["one-clip"], "result.mp4")
            pipeline.return_value.frames = [["one-clip"], ["other-clip"]]
            with self.assertRaisesRegex(ValueError, "exactly one VACE clip"):
                comparison.run_fixture(pipeline, "reviewed.png", "result.mp4")
            self.assertEqual(export.call_count, 1)
            pipeline.device = SimpleNamespace(type="cpu")
            with self.assertRaisesRegex(ValueError, "not initialized"):
                comparison.run_fixture(pipeline, "reviewed.png", "result.mp4")
            self.assertEqual(pipeline.call_count, 2)


@unittest.skipIf(Image is None, "Pillow is installed in the adapter CPU test job")
class VaceConditioningTest(unittest.TestCase):
    def test_conditioning_keeps_scene_and_inpaints_old_ball_area(self):
        scene = Image.new("RGB", comparison.SIZE, (100, 120, 143))
        ImageDraw.Draw(scene).ellipse((188, 275, 324, 411), fill=(240, 190, 39))
        with patch.object(comparison, "_read_fixture", return_value=scene):
            args, lift = comparison.fixture_arguments("offline-synthetic-fixture")
        frames, masks = args["video"], args["mask"]
        self.assertEqual((len(frames), len(masks), args["num_inference_steps"], args["output_type"]), (81, 81, 10, "pil"))
        self.assertEqual(lift, 68)
        for index in (0, 24, 52, 80):
            self.assertEqual(frames[index].tobytes(), scene.tobytes())
            self.assertEqual(masks[index].getextrema(), (0, 0))
        for index in (12, 40):
            self.assertEqual(frames[index].getpixel((256, 343 - lift)), (240, 190, 39))
            self.assertEqual(masks[index].getpixel((256, 343 - lift)), 0)
            self.assertEqual(frames[index].getpixel((256, 390)), (128, 128, 128))
            self.assertEqual(masks[index].getpixel((256, 390)), 255)
            self.assertEqual(frames[index].getpixel((30, 390)), scene.getpixel((30, 390)))
            self.assertEqual(masks[index].getpixel((30, 390)), 0)
        self.assertEqual(masks[14].getextrema(), (255, 255))
        self.assertEqual(frames[14].getpixel((256, 343)), (128, 128, 128))

        nearest = [(2 * index + 1) * 81 // 42 for index in range(21)]
        self.assertEqual([index for index, frame in enumerate(nearest) if masks[frame].getextrema()[0] == 0],
                         [0, 3, 6, 10, 13, 20])

    def test_changed_hints_or_prompt_stop_before_cuda(self):
        image = Image.new("RGB", comparison.SIZE)
        mask = Image.new("L", comparison.SIZE)
        args = dict(video=[image] * 81, mask=[mask] * 81, prompt=comparison.PROMPT)
        expected = comparison.conditioning_digest(args)
        pipeline = Mock()
        variants = [dict(args, prompt="different"), dict(args, mask=[mask]*80+[Image.new("L", comparison.SIZE, 255)]),
                    dict(args, video=[Image.new("RGB", comparison.SIZE, "yellow")]+[image]*80)]
        for changed in variants:
            with patch.object(comparison, "REVIEWED_DIGEST", expected), patch.object(
                comparison, "fixture_arguments", return_value=(changed, 76)
            ), self.assertRaisesRegex(ValueError, "Unreviewed VACE conditioning"):
                comparison.run_fixture(pipeline, "fixture", "result.mp4")
        pipeline.assert_not_called()

    def test_rejects_replaced_fixture_before_writing_files(self):
        with TemporaryDirectory() as directory:
            alternate = Path(directory) / "alternate.png"
            Image.new("RGB", (640, 640), "yellow").save(alternate)
            output = Path(directory) / "new"
            with self.assertRaisesRegex(ValueError, "exact reviewed synthetic"):
                comparison.review_inputs(alternate, output)
            self.assertFalse(output.exists())

    @unittest.skipUnless(os.environ.get("SLOP_VACE_REVIEWED_FIXTURE"), "Exact operator fixture remains local")
    def test_real_reviewed_fixture(self):
        with TemporaryDirectory() as directory:
            output = Path(directory) / "new"
            evidence = comparison.review_inputs(os.environ["SLOP_VACE_REVIEWED_FIXTURE"], output)
            self.assertEqual(evidence["liftPixels"], 76)
            self.assertEqual(evidence["promptSha256"], "6e19efe6df43178283251c503164368869e869f11166adc567b95d5801794acd")
            self.assertEqual(evidence["inferenceCalls"], 0)
            self.assertEqual(len(list(output.glob("*.png"))), 12)
            with self.assertRaises(FileExistsError):
                comparison.review_inputs(os.environ["SLOP_VACE_REVIEWED_FIXTURE"], output)

    @unittest.skipUnless(os.environ.get("SLOP_VACE_NATIVE_CPU_FIXTURE"), "Requires the pinned native VACE dependencies and reviewed fixture")
    def test_native_vace_preprocessing_keeps_all_six_conditioned_intervals(self):
        import torch
        from diffusers import WanVACEPipeline
        from diffusers.video_processor import VideoProcessor

        args, _ = comparison.fixture_arguments(os.environ["SLOP_VACE_NATIVE_CPU_FIXTURE"])
        pipeline = SimpleNamespace(vae_scale_factor_spatial=8, vae_scale_factor_temporal=4,
                                   transformer=SimpleNamespace(config=SimpleNamespace(patch_size=(1, 2, 2))),
                                   video_processor=VideoProcessor(vae_scale_factor=8))
        with torch.no_grad():
            video, mask, references = WanVACEPipeline.preprocess_conditions(
                pipeline, video=args["video"], mask=args["mask"], height=512, width=512, num_frames=81,
                device=torch.device("cpu"), dtype=torch.float32,
            )
            self.assertEqual(tuple(video.shape), (1, 3, 81, 512, 512))
            self.assertEqual(references, [[]])
            del video
            native_mask = WanVACEPipeline.prepare_masks(pipeline, mask, references)
            # Contrast the original, single-frame hint masks on the same input.
            for index in range(81):
                if index not in comparison.GROUND + comparison.APEX:
                    mask[:, :, index].fill_(1)
            single = WanVACEPipeline.prepare_masks(pipeline, mask, references)
            self.assertEqual((single[0].amin(dim=(0, 2, 3)) == 0).nonzero().flatten().tolist(), [10, 13])
        self.assertEqual(tuple(native_mask.shape), (1, 64, 21, 64, 64))
        self.assertEqual((native_mask[0].amin(dim=(0, 2, 3)) == 0).nonzero().flatten().tolist(), [0, 3, 6, 10, 13, 20])
        self.assertEqual((native_mask[0].amax(dim=(0, 2, 3)) == 0).nonzero().flatten().tolist(), [0, 6, 13, 20])


class ComparisonPermitTest(unittest.TestCase):
    def test_only_exact_signed_comparison_permit_is_accepted(self):
        from test_official import permit, SECRET
        from jobs import validate_permit
        from hashlib import sha256
        from uuid import uuid4

        job, campaign = str(uuid4()), str(uuid4())
        body = dict(id=job, campaign=campaign, modelId=comparison.MODEL, modelRevision=comparison.REVISION,
                    conditioningSha256=comparison.REVIEWED_DIGEST, seed=1, steps=10,
                    pixelSha256=comparison.PIXEL_HASH, imageSha256=comparison.FIXTURE_HASH, promptSha256=sha256(comparison.PROMPT.encode()).hexdigest())
        args = (SECRET, 'account-a', campaign, job, comparison.FIXTURE_HASH, comparison.PROMPT, 1)
        token = permit(**body)[0]
        self.assertEqual(comparison.validate_vace_permit(token, *args), job)
        with self.assertRaises(ValueError):
            validate_permit(token, SECRET, 'account-a', comparison.FIXTURE_HASH, comparison.PROMPT, 1)
        for key, value in dict(id=str(uuid4()), campaign=str(uuid4()), subject='account-b', seed=True,
                               steps=36, expiresAt=1, modelRevision='0'*40, imageSha256='0'*64,
                               conditioningSha256='0'*64, promptSha256='0'*64).items():
            with self.subTest(key=key), self.assertRaises(ValueError):
                comparison.validate_vace_permit(permit(**{**body, key: value})[0], *args)
        with self.assertRaises(ValueError):
            comparison.validate_vace_permit(permit()[0], *args)
