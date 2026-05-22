# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ICU ("I See You") is a Python project aimed at gathering publicly available information (OSINT) about people, organizations, agencies, businesses, and homes from minimal input. The goal is maximum data extraction with minimum known information.

## Current State

This repository is in its initial stage — no source code exists yet. The `.gitignore` is a comprehensive Python template covering common tooling (pytest, mypy, ruff, Django, Flask, Scrapy, Jupyter, etc.), indicating the intended tech stack.

## Language & Tooling

- **Language:** Python
- **Linter/formatter signals from `.gitignore`:** `ruff` (`.ruff_cache/`), `mypy` (`.mypy_cache/`), `pytest` (`.pytest_cache/`)
- **Package manager signals:** pip, pipenv, poetry, pdm, uv, pixi are all acknowledged — no one tool is locked in yet

## Architecture Expectations

As code is added, this section should be updated to reflect:
- Entry points and CLI structure
- Data source modules (per-source scrapers/APIs)
- Data aggregation and correlation logic
- Output/reporting format

## Development Setup

Once a `pyproject.toml`, `setup.py`, or `requirements.txt` is added, document the install and run commands here. Until then, establish a virtual environment before adding dependencies:

```bash
python -m venv .venv
source .venv/bin/activate  # or .venv\Scripts\activate on Windows
```
