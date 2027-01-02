import json
from types import SimpleNamespace
import tempfile
import unittest
from pathlib import Path
from TRAINING.data_curator import curate_records, contains_sensitive_data, license_is_approved, write_jsonl, run_curation
from TRAINING.train_runner import load_approved_jsonl, sha256_file
class CuratorTests(unittest.TestCase):
    def test_license_allowlist_is_conservative(self):
        self.assertTrue(license_is_approved("apache-2.0"))
        self.assertFalse(license_is_approved("unknown"))
        self.assertFalse(license_is_approved(None))
    def test_stream_rows_are_deduplicated_and_review_only(self):
        rows=curate_records([{"text":"A useful public example."},{"text":" a USEFUL public example. "},
            {"text":"Contact me at person@example.com"},{"text":"A second valid example."}],
            dataset_id="org/demo",revision="abc123",license_id="apache-2.0",limit=10)
        self.assertEqual(len(rows),2)
        self.assertFalse(rows[0]["training_eligible"])
        self.assertEqual(rows[0]["review_status"],"pending_human_review")
    def test_pii_and_secret_filter(self):
        self.assertTrue(contains_sensitive_data("mail me at a@b.com"))
        self.assertTrue(contains_sensitive_data("api_key=abcdef"))
    def test_huggingface_card_data_object_license_is_read(self):
        class Info:
            sha = "fixed-commit"
            card_data = SimpleNamespace(license="mit")
        seen = {}
        def metadata_loader(dataset_id, revision): return Info()
        def stream_loader(dataset_id, split, revision):
            seen.update(dataset_id=dataset_id, split=split, revision=revision)
            return [{"text":"A streamed public training sample."}]
        with tempfile.TemporaryDirectory() as tmp:
            out=Path(tmp)/"stage.jsonl"
            count=run_curation("org/dataset","main","train",10,str(out),metadata_loader=metadata_loader,stream_loader=stream_loader)
            self.assertEqual(count,1)
            self.assertEqual(seen["revision"],"fixed-commit")
    def test_output_is_jsonl_and_hashable(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"stage.jsonl"
            rows=curate_records([{"text":"A reviewed sample text."}],dataset_id="demo",revision="rev",license_id="mit")
            write_jsonl(rows,path)
            self.assertEqual(len(path.read_text().splitlines()),1)
            self.assertEqual(len(sha256_file(path)),64)
    def test_training_gate_requires_explicit_human_approval(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"data.jsonl"
            path.write_text(json.dumps({"text":"sample","training_eligible":False,"review_status":"pending_human_review"})+"\n")
            with self.assertRaisesRegex(ValueError,"not human-approved"):
                load_approved_jsonl(path)
            path.write_text(json.dumps({"text":"sample","training_eligible":True,"review_status":"approved"})+"\n")
            self.assertEqual(load_approved_jsonl(path)[0]["text"],"sample")
            path.write_text(json.dumps({"messages":[{"role":"user","content":"x"},{"role":"assistant","content":"y"}],"training_eligible":True,"review_status":"approved"})+"\n")
            self.assertEqual(len(load_approved_jsonl(path,require_messages=True)),1)
if __name__=="__main__": unittest.main()
