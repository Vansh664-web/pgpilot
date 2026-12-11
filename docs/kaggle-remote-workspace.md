# Kaggle remote workspace

Project history includes a phase where a Kaggle notebook acted as a remote
build/scratch environment for PGPilot (see `docs/IMPLEMENTATION_STATUS.md` for
status). This document records how that works and its limits.

## What it is for

- Running long jobs on Kaggle's free GPUs/CPUs (embeddings batches, dataset
  prep, one-off verification notebooks) without tying up a local machine.
- Scratch space for experiments that should not touch the local checkout.

## What it is not

- Not the deployment target. Production runs from the Next.js build (`apps/web`)
  against Supabase; Kaggle holds no secrets and no production data.
- Not the source of truth. Git is. A notebook is a throwaway artifact.

## How to use it

1. Sign in at kaggle.com; enable the Kaggle API (Account → Create New Token).
2. Create a notebook (or use the MCP `kaggle` server: `save_notebook` +
   `run_notebook`).
3. Inside the notebook, work under `/kaggle/working`. Inputs (read-only) live
   under `/kaggle/input`.
4. Outputs you want locally: download via the API/CLI
   (`kaggle kernels output <user>/<slug>`), or copy text out of the notebook.
5. Anything that must persist goes back into this repo via a PR.

## Hard rules

- Never put secrets (service role keys, Razorpay secrets, user data) into a
  notebook — Kaggle is shared infrastructure and notebooks can be public.
- No production writes from Kaggle. Read-only experiments and synthetic data only.
- Do not paste personal data of tenants into notebooks; use synthetic fixtures.
- If a notebook crashes, treat its outputs as untrusted until re-run end to end.

## Reproducibility

Pin dataset versions in the notebook metadata, record the notebook slug and
version in the commit message when results land in the repo, and keep the
notebook logic minimal enough to re-run top-to-bottom.

## Status (2026-12-12)

No production dependency on Kaggle. All current build/test/deploy work happens
locally and in CI on this repository. The remote workspace remains available for
one-off compute jobs.
