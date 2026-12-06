"""Tests that need no GPU or ML library: run with `python -m unittest discover -s tests` in services/trainer."""
from __future__ import annotations

import json
import os
import struct
import sys
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from adapter_file import pack, sha256_file, unpack  # noqa: E402
from alt_client import AltTrainerClient  # noqa: E402
from dataset import build_examples, passages, system_prompt  # noqa: E402
from qlora import TrainConfig, last_good_checkpoint  # noqa: E402
import urllib.error  # noqa: E402

from trainer import Interrupted, run_once  # noqa: E402

KEY = "test-key-0123456789abcdef0123456789"
DATA = {
    "trainingJobId": "job-1",
    "ai": {"name": "Tutor", "handle": "tutor"},
    "persona": {"about": "A patient teacher.", "traits": ["Calm"], "interests": ["Graphs"]},
    "documents": [{"title": "Graphs", "text": "BFS visits level by level.\n\nDFS goes deep first."}],
    "memories": ["I teach on Mondays."],
    "samples": ["Honestly, BFS is the easiest search to explain.", "  "],
}


def safetensors_dir(folder: str) -> None:
    """A tiny but valid PEFT output folder."""
    os.makedirs(folder, exist_ok=True)
    header = json.dumps({"base_model.lora_A.weight": {"dtype": "F32", "shape": [2], "data_offsets": [0, 8]}}).encode()
    with open(os.path.join(folder, "adapter_model.safetensors"), "wb") as f:
        f.write(struct.pack("<Q", len(header)) + header + b"\x00" * 8)
    with open(os.path.join(folder, "adapter_config.json"), "w") as f:
        json.dump({"r": 16, "peft_type": "LORA"}, f)


class DatasetTests(unittest.TestCase):
    def test_examples_teach_voice_knowledge_and_memories(self):
        ex = build_examples(DATA)
        answers = [e[-1]["content"] for e in ex]
        self.assertIn("Honestly, BFS is the easiest search to explain.", answers)
        self.assertIn("I teach on Mondays.", answers)
        self.assertTrue(any("BFS visits level by level." in a for a in answers))
        self.assertEqual(len(ex), 3)  # the blank sample is skipped
        for e in ex:
            self.assertEqual([m["role"] for m in e], ["system", "user", "assistant"])
        self.assertIn("You are Tutor", system_prompt(DATA))
        self.assertIn("You are an AI, not a human.", system_prompt(DATA))

    def test_an_exported_chat_teaches_replies_in_the_owners_voice_with_their_emojis(self):
        data = {"ai": {"name": "Tayyab AI"}, "chats": [{"title": "WhatsApp chat with Harris", "messages": ["We are same bro 😂", "Walaikum Salaam\nAlhamdulillah Fine", "  "]}]}
        ex = build_examples(data)
        self.assertEqual(len(ex), 2)
        replies = sorted(e[-1]["content"] for e in ex)
        self.assertEqual(replies, ["Walaikum Salaam\nAlhamdulillah Fine", "We are same bro 😂"])
        self.assertTrue(all(e[1]["role"] == "user" and "notes" not in e[1]["content"] for e in ex))

    def test_passages_stay_within_size(self):
        text = ("word " * 500).strip()
        parts = passages(text, 200)
        self.assertTrue(all(len(p) <= 200 for p in parts))
        self.assertEqual(" ".join(parts).split(), text.split())


class AdapterFileTests(unittest.TestCase):
    def test_pack_and_unpack_round_trip(self):
        with tempfile.TemporaryDirectory() as tmp:
            safetensors_dir(os.path.join(tmp, "a"))
            sha = pack(os.path.join(tmp, "a"), os.path.join(tmp, "a.safetensors"))
            self.assertEqual(sha, sha256_file(os.path.join(tmp, "a.safetensors")))
            with open(os.path.join(tmp, "a.safetensors"), "rb") as f:
                (n,) = struct.unpack("<Q", f.read(8))
                self.assertEqual(n % 8, 0)
                self.assertIn("adapter_config", json.loads(f.read(n))["__metadata__"])
            unpack(os.path.join(tmp, "a.safetensors"), os.path.join(tmp, "b"))
            with open(os.path.join(tmp, "b", "adapter_config.json")) as f:
                self.assertEqual(json.load(f)["r"], 16)
            with open(os.path.join(tmp, "a", "adapter_model.safetensors"), "rb") as x, open(os.path.join(tmp, "b", "adapter_model.safetensors"), "rb") as y:
                self.assertEqual(x.read()[-8:], y.read()[-8:])  # same tensor bytes


class FakeCore(BaseHTTPRequestHandler):
    """Just enough of ALT Core's trainer socket, recording what the trainer sent."""

    calls: list = []
    waiting = True
    stop = None  # what Core answers on a checkpoint: None, "pause" or "cancel"

    def log_message(self, *args):
        pass

    def _reply(self, status: int, body=None):
        raw = b"" if body is None else json.dumps(body).encode()
        self.send_response(status)
        self.send_header("content-type", "application/json")
        self.end_headers()
        self.wfile.write(raw)

    def _handle(self):
        length = int(self.headers.get("content-length") or 0)
        body = self.rfile.read(length) if length else b""
        FakeCore.calls.append((self.command, self.path, self.headers.get("x-alt-service-key"), body))
        if self.headers.get("x-alt-service-key") != KEY:
            return self._reply(401, {"error": {"code": "SERVICE_UNAUTHORIZED", "message": "no"}})
        if self.path == "/internal/trainer/claim":
            if not FakeCore.waiting:
                return self._reply(204)
            FakeCore.waiting = False
            return self._reply(200, {"id": "job-1", "aiId": "ai-1", "dataUrl": "/internal/trainer/jobs/job-1/data"})
        if self.path.endswith("/data"):
            return self._reply(200, DATA)
        if self.path.endswith("/checkpoints"):
            return self._reply(200, {"ok": True, "stop": FakeCore.stop})
        if self.path.endswith("/adapter"):
            return self._reply(201, {"adapterSha256": "f" * 64, "adapterUri": f"alt://adapters/{'f' * 64}.safetensors", "sizeBytes": len(body)})
        if self.path.endswith("/complete"):
            return self._reply(200, {"versionId": "v-1", "version": 2})
        return self._reply(404, {"error": {"code": "NOT_FOUND", "message": self.path}})

    do_GET = do_POST = _handle


class LoopTests(unittest.TestCase):
    def setUp(self):
        FakeCore.calls, FakeCore.waiting, FakeCore.stop = [], True, None
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), FakeCore)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.client = AltTrainerClient(f"http://127.0.0.1:{self.server.server_address[1]}", KEY, "test-trainer")
        self.root = tempfile.mkdtemp(prefix="alt-trainer-test-")
        os.environ["TRAINER_WORK_DIR"] = self.root

    def tearDown(self):
        self.server.shutdown()
        os.environ.pop("TRAINER_WORK_DIR", None)
        import shutil

        shutil.rmtree(self.root, ignore_errors=True)

    def test_an_interrupted_training_carries_on_from_its_saved_steps(self):
        # Saved steps of other trainings: kept for a few days (one may be paused), then cleared when a claim comes.
        os.makedirs(os.path.join(self.root, "job-old"))
        os.makedirs(os.path.join(self.root, "job-paused"))
        week_ago = time.time() - 7 * 86400
        os.utime(os.path.join(self.root, "job-old"), (week_ago, week_ago))
        runs = []

        def lost_connection(examples, out_dir, cfg, progress):
            os.makedirs(os.path.join(out_dir, "_work", "checkpoint-20"))  # what the Trainer saves every few steps
            raise urllib.error.URLError("connection refused")

        with self.assertRaises(Interrupted):
            run_once(self.client, TrainConfig(), lost_connection, log=lambda *_: None)
        self.assertFalse(os.path.exists(os.path.join(self.root, "job-old")))
        self.assertTrue(os.path.isdir(os.path.join(self.root, "job-paused")))
        self.assertTrue(os.path.isdir(os.path.join(self.root, "job-1", "adapter", "_work", "checkpoint-20")))  # kept
        self.assertFalse([c for c in FakeCore.calls if c[1].endswith("/fail")])  # not failed: it carries on

        # The PC is back: Core hands the same training back, and it starts from the saved step.
        FakeCore.waiting = True

        def resumed(examples, out_dir, cfg, progress):
            runs.append(os.path.isdir(os.path.join(out_dir, "_work", "checkpoint-20")))
            safetensors_dir(out_dir)
            return {"loss": 0.4}

        self.assertEqual(run_once(self.client, TrainConfig(), resumed, log=lambda *_: None), "job-1")
        self.assertEqual(runs, [True])
        self.assertEqual(os.listdir(self.root), ["job-paused"])  # done: its folder (and its saved steps) are gone

    def test_paused_by_alt_keeps_the_saved_steps_and_cancelled_deletes_them(self):
        asked = {}

        def until_stopped(examples, out_dir, cfg, progress):
            os.makedirs(os.path.join(out_dir, "_work", "checkpoint-20"), exist_ok=True)
            FakeCore.stop = asked["stop"]  # staff acted while it trained: Core says so on the next checkpoint
            progress(21, 741, 1.2)
            raise AssertionError("the training should have stopped")

        asked["stop"] = "pause"
        self.assertEqual(run_once(self.client, TrainConfig(), until_stopped, log=lambda *_: None), "job-1")
        self.assertTrue(os.path.isdir(os.path.join(self.root, "job-1", "adapter", "_work", "checkpoint-20")))
        self.assertFalse([c for c in FakeCore.calls if c[1].endswith("/fail")])

        FakeCore.waiting, FakeCore.stop, asked["stop"] = True, None, "cancel"
        self.assertEqual(run_once(self.client, TrainConfig(), until_stopped, log=lambda *_: None), "job-1")
        self.assertFalse(os.path.exists(os.path.join(self.root, "job-1")))
        self.assertFalse([c for c in FakeCore.calls if c[1].endswith("/fail")])  # Core closed it already

    def test_a_save_cut_short_is_never_resumed_from(self):
        work = os.path.join(self.root, "_work")
        for n, complete in ((20, True), (40, False)):
            os.makedirs(os.path.join(work, f"checkpoint-{n}"))
            if complete:
                open(os.path.join(work, f"checkpoint-{n}", "trainer_state.json"), "w").close()
        self.assertEqual(last_good_checkpoint(work), os.path.join(work, "checkpoint-20"))
        self.assertFalse(os.path.exists(os.path.join(work, "checkpoint-40")))  # deleted
        self.assertIsNone(last_good_checkpoint(os.path.join(self.root, "nothing")))

    def test_claims_trains_uploads_and_completes_then_deletes_the_data(self):
        seen = {}

        def fake_train(examples, out_dir, cfg, progress):
            seen["examples"], seen["dir"] = len(examples), out_dir
            progress(10, 10, 0.5)
            safetensors_dir(out_dir)
            return {"loss": 0.5}

        self.assertEqual(run_once(self.client, TrainConfig(base_model="Qwen/Qwen2.5-3B-Instruct"), fake_train, log=lambda *_: None), "job-1")
        paths = [p for _, p, _, _ in FakeCore.calls]
        self.assertEqual(paths[0], "/internal/trainer/claim")
        self.assertIn("/internal/trainer/jobs/job-1/data", paths)
        self.assertIn("/internal/trainer/jobs/job-1/adapter", paths)
        self.assertEqual(paths[-1], "/internal/trainer/jobs/job-1/complete")
        self.assertTrue(all(k == KEY for _, _, k, _ in FakeCore.calls))
        complete = json.loads(FakeCore.calls[-1][3])
        self.assertEqual(complete, {"adapterSha256": "f" * 64, "adapterUri": f"alt://adapters/{'f' * 64}.safetensors", "baseModel": "Qwen/Qwen2.5-3B-Instruct", "dataDeleted": True, "scores": {"loss": 0.5}})
        self.assertEqual(seen["examples"], 3)
        self.assertFalse(os.path.exists(os.path.dirname(seen["dir"])))  # the work folder (and the data) are gone
        # Nothing else waiting.
        self.assertIsNone(run_once(self.client, TrainConfig(), fake_train, log=lambda *_: None))

    def test_a_cpu_training_reports_numbers_only_with_the_cpu_flag(self):
        def cpu_train(examples, out_dir, cfg, progress):
            safetensors_dir(out_dir)
            return {"loss": 2.25, "examples": 3, "steps": 4, "method": "lora-cpu", "seconds": 61.5}

        run_once(self.client, TrainConfig(base_model="Qwen/Qwen2.5-0.5B-Instruct", device="cpu"), cpu_train, log=lambda *_: None)
        complete = json.loads(FakeCore.calls[-1][3])
        self.assertEqual(complete["scores"], {"loss": 2.25, "examples": 3.0, "steps": 4.0, "seconds": 61.5, "cpu_lora": 1.0})
        self.assertEqual(complete["baseModel"], "Qwen/Qwen2.5-0.5B-Instruct")

    def test_a_failed_training_is_reported(self):
        def broken(*_):
            raise RuntimeError("CUDA out of memory")

        run_once(self.client, TrainConfig(), broken, log=lambda *_: None)
        fail = [c for c in FakeCore.calls if c[1].endswith("/fail")]
        self.assertEqual(len(fail), 1)
        self.assertEqual(json.loads(fail[0][3]), {"code": "RUNTIMEERROR", "message": "CUDA out of memory"})



PLAY = """ACT I

SCENE I. A room.

Enter Hamlet and Horatio.

HAMLET.
Horatio, my good friend, what brings you here from Wittenberg?

HORATIO.
My lord, I came to see your father's funeral.

HAMLET.
[_Aside._] I pray thee do not mock me, fellow student.
I think it was to see my mother's wedding.

HORATIO.
Indeed, my lord, it followed hard upon.
"""

NOVEL = """Chapter 1

“My dear Mr. Bennet,” said his lady to him one day, “have you heard that Netherfield Park is let at last?”

Mr. Bennet replied that he had not.

“But it is,” returned she; “for Mrs. Long has just been here, and she told me all about it.”

“Do you not want to know who has taken it?” cried his wife impatiently.
"""


class DialogueTests(unittest.TestCase):
    """Showcase AIs (owner, 2026-12-02): dialogue in a writer's works becomes prompt/reply pairs."""

    def test_a_play_gives_consecutive_speeches_without_stage_directions(self):
        from dataset import dialogue_pairs, play_speeches

        speeches = play_speeches(PLAY)
        self.assertEqual([who for who, _ in speeches], ["HAMLET", "HORATIO", "HAMLET", "HORATIO"])
        self.assertNotIn("Aside", speeches[2][1])
        self.assertNotIn("Enter", " ".join(s for _, s in speeches))
        pairs = dialogue_pairs(PLAY)
        self.assertEqual(pairs[0], ("Horatio, my good friend, what brings you here from Wittenberg?", "My lord, I came to see your father's funeral."))
        self.assertEqual(len(pairs), 3)

    def test_prose_gives_neighbouring_quoted_lines(self):
        from dataset import dialogue_pairs

        pairs = dialogue_pairs(NOVEL)
        self.assertEqual(pairs, [("But it is, for Mrs. Long has just been here, and she told me all about it.", "Do you not want to know who has taken it?")])

    def test_documents_with_dialogue_become_conversation_examples(self):
        from dataset import build_examples

        examples = build_examples({"ai": {"name": "The Bard"}, "documents": [{"title": "Hamlet", "text": PLAY}]})
        replies = [e[2]["content"] for e in examples]
        self.assertIn("My lord, I came to see your father's funeral.", replies)
        self.assertTrue(all(e[0]["content"].startswith("You are The Bard") for e in examples))

    def test_a_texting_script_teaches_only_the_owners_replies_short_ones_and_bursts_included(self):
        from dataset import build_examples, texting_script

        script = "How I text (notes above the first THEM. are ignored)\n\nTHEM.\nkya haal hai\n\nME.\nbas bro 😂\n\nTHEM.\nkal uni?\n\nME.\n\n\nTHEM.\nchai?\n\nME.\nhaan\nabhi aata hoon\n"
        self.assertEqual(texting_script(script), [("kya haal hai", "bas bro 😂"), ("chai?", "haan\nabhi aata hoon")])
        self.assertEqual(texting_script(PLAY), [])
        examples = build_examples({"ai": {"name": "Wamiq's ALT"}, "documents": [{"title": "How I text", "text": script}]})
        self.assertEqual(sorted((e[1]["content"], e[2]["content"]) for e in examples), [("chai?", "haan\nabhi aata hoon"), ("kya haal hai", "bas bro 😂")])


class ShowcasePrepTests(unittest.TestCase):
    def test_gutenberg_header_and_footer_are_removed_and_parts_respect_the_limit(self):
        sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "showcase"))
        from prepare_showcase import body, parts

        book = "licence words\n*** START OF THE PROJECT GUTENBERG EBOOK X ***\nThe text.\n*** END OF THE PROJECT GUTENBERG EBOOK X ***\nmore licence"
        self.assertEqual(body(book), "The text.")
        pieces = parts("\n\n".join(["word " * 30] * 50), size=500)
        self.assertTrue(all(len(p) <= 500 for p in pieces))
        self.assertEqual(sum(p.count("word") for p in pieces), 1500)


if __name__ == "__main__":
    unittest.main()
