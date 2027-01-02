# QUBIRA data and training pipeline (Sprint 5)
## Curation
Run `python TRAINING/data_curator.py --dataset-id OWNER/DATASET --limit 300`. The script resolves the dataset revision from Hugging Face metadata, uses `streaming=True`, requires a conservative SPDX license allowlist, filters duplicates and obvious email/phone/secret patterns, and writes `TRAINING/staging_dataset.jsonl`. Every row is marked `pending_human_review` and `training_eligible: false`.

The curation output is not approved ground truth. A human must review it, remove unsuitable material, and create separate `TRAINING/approved/train.jsonl` and `validation.jsonl` files. Every row must explicitly set `review_status: approved` and `training_eligible: true`.

## Training
Use `python TRAINING/train_runner.py --method lora --model-id MODEL --data-dir TRAINING/approved` for the existing CUDA LoRA trainer, or `--method mezo --dataset TRAINING/approved/train.jsonl` for the experimental two-point MeZO runner. MeZO is capped by `--max-parameters` because its perturbation memory and compute cost grow with model size. It is not a production-scale foundation-model training claim.

Every successful run writes a manifest containing model ID, method, parameters, dataset SHA-256 values, measured metrics, and hashes for locally generated weight files. Weight files are artifacts and are not committed automatically.

## GitHub Actions
The manual `train.yml` workflow has separate modes. `curate` runs on GitHub-hosted compute and uploads a short-lived review artifact. `train` requires a self-hosted runner labelled `gpu` and only accepts files already placed in `TRAINING/approved/`. No secrets or personal data are printed. Public datasets do not require `HF_TOKEN`; private/gated datasets may require it as a repository secret.
