# QUBIRA LoRA training

This is a real supervised fine-tuning pipeline, separate from NERVE retrieval. It produces a PEFT LoRA adapter; it does not train a foundation model from scratch.

## Pipeline

1. Run the pinned Natural Instructions review-corpus workflow.
2. Run `node scripts/prepare-sft-dataset.mjs artifacts/natural-instructions-sft-candidates.jsonl artifacts/sft`.
3. Review `artifacts/sft/manifest.json`, licenses, and sample quality. The splitter groups by task ID to avoid task leakage across train/validation/test.
4. Train on a CUDA GPU:
   `python -m pip install -r training/requirements.txt`
   `python training/train_lora.py --model-id <HF-checkpoint-matching-Workers-AI-base>`
5. Evaluate held-out tasks and inspect generations before any upload.
6. Upload only if the adapter is compatible with a Workers AI LoRA-supported base model and the account owner explicitly approves the account resource creation.

## Important compatibility requirement

The Hugging Face checkpoint used for training must be the exact compatible base architecture/weights corresponding to the Workers AI model selected for inference. Do not train on an arbitrary model and attach the adapter to a different base. Cloudflare's current LoRA interface requires `adapter_config.json` and `adapter_model.safetensors`, adapter size below 300 MB, and supported rank/model architecture. Check the live Cloudflare LoRA model compatibility documentation before training or uploading.

## Safety and licensing

The current Natural Instructions source is pinned in `scripts/ingest-natural-instructions.mjs`. The ingestion script checks task-level instance-license metadata and excludes bulk Instances. This does not replace a human license review. Training data is candidate material, not guaranteed factual truth. This initial corpus is mostly English; add independently licensed Arabic and multilingual corpora plus original QUBIRA examples before claiming multilingual training coverage.

## Costs and execution

The training workflow is manual and requires a configured self-hosted GitHub Actions runner labelled `gpu`. It will not silently start paid cloud compute. No adapter is deployed automatically. Cloudflare upload is a separate, explicitly gated workflow requiring `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` repository secrets.
