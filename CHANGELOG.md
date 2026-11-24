# Changelog

All notable changes to **CLIPVERSE** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added
- Monorepo workspace configuration (`pnpm-workspace.yaml`, `package.json`, and `turbo.json`).
- Package structure:
  - `packages/config`: Shared TypeScript compiler configurations.
  - `packages/shared`: Shared domain models, enums (job statuses, video sources, social platforms), and interfaces.
  - `apps/web`: Next.js web dashboard application foundation.
  - `apps/api`: Core API service foundation.
  - `services/worker`: Asynchronous video processing worker foundation.

### Planned
- Dependency installation and lockfile generation.
- Next.js Web Dashboard foundation.
- Asynchronous video processing worker with FFmpeg.
- AI transcription and viral hook identification pipelines.
- Multi-platform social publishing integrations.

---

## [0.1.0] - 2026-11-24

### Added
- **Repository Architecture & Governance**:
  - `AGENTS.md` containing strict engineering rules, conventional commit guidelines, and AI collaboration policies.
  - `.editorconfig` for consistent formatting across development environments.
  - Comprehensive `.gitignore` covering Node, pnpm, Python, build artifacts, environment files, and video media temp caches.
- **Community Standards & GitHub Workflow**:
  - `CODE_OF_CONDUCT.md` based on Contributor Covenant v2.1.
  - `CONTRIBUTING.md` defining branching rules, commit standards, and pull request procedures.
  - `SECURITY.md` establishing vulnerability disclosure policies and contact guidelines.
  - GitHub issue templates for bug reports and feature requests.
  - GitHub pull request template with engineering checklist.
- **Technical Documentation**:
  - `docs/ARCHITECTURE.md` outlining system architecture, data flow, pipeline stages, and security models.
  - `docs/DEVELOPMENT.md` providing prerequisites, setup steps, directory layout, and development guidelines.
  - `docs/ROADMAP.md` tracking phase breakdown, deliverables, and milestone priorities.
- **Configuration & Environment**:
  - `.env.example` comprehensive template covering databases, auth, cloud storage, Redis queues, AI models, and social APIs.
  - `README.md` full repository documentation and overview.
