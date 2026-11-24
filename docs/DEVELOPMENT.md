# CLIPVERSE — Development Guide

Welcome to the CLIPVERSE development guide. This document provides setup instructions, workflow guidelines, and debugging tips for contributors and developers.

---

## 1. Prerequisites

Before setting up the project, ensure you have installed:

- **Node.js**: v20+ LTS (Tested on v20.x, v22.x, v26.x)
- **Package Manager**: **pnpm** (v9+ recommended)
- **Git**: v2.30+
- **FFmpeg**: v5+ (required for media processing and audio extraction)
- **Python**: v3.10+ (for AI/ML worker modules if running locally)

---

## 2. Getting Started

### Step 1: Clone Repository
```bash
git clone https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App.git
cd CLIPVERSE---A-Clipping-Automation-App
```

### Step 2: Environment Setup
Copy the example environment configuration:
```bash
cp .env.example .env
```
Fill in the necessary configuration values (database connection string, AI API keys, storage bucket credentials).

### Step 3: Install Dependencies
```bash
pnpm install
```

---

## 3. Recommended Project Structure

When implementing the application modules, follow this monorepo / workspace layout:

```text
CLIPVERSE/
├── .github/                  # GitHub workflows, issue templates, PR templates
├── docs/                     # Architectural, developmental, and roadmap docs
│   ├── ARCHITECTURE.md       # High-level architecture and system design
│   ├── DEVELOPMENT.md        # This development guide
│   └── ROADMAP.md            # Milestones, feature roadmap, and progress
├── apps/
│   ├── web/                  # Next.js web dashboard frontend
│   └── api/                  # Main API backend service
├── services/
│   └── worker/               # Background video processing & clipping service
├── packages/
│   ├── config/               # Shared ESLint, Prettier, and TS configs
│   └── shared/               # Shared TypeScript types, schemas, and utils
├── .editorconfig             # Standard code formatting across editors
├── .env.example              # Template for environment variables
├── .gitignore                # Git ignore patterns
├── AGENTS.md                 # Engineering rules & AI agent collaboration guidelines
├── CHANGELOG.md              # Project change log
├── CODE_OF_CONDUCT.md        # Community guidelines
├── CONTRIBUTING.md            # Contribution workflow and guidelines
├── README.md                 # Project introduction and quick-start
└── SECURITY.md               # Security policy and disclosure process
```

---

## 4. Development Commands (Standard Convention)

Once application packages are initialized:

| Command | Action |
| --- | --- |
| `pnpm dev` | Start all services in development mode with hot-reloading |
| `pnpm build` | Compile and build all applications and packages |
| `pnpm lint` | Run ESLint across all workspaces |
| `pnpm type-check` | Run TypeScript compiler type-check (`tsc --noEmit`) |
| `pnpm test` | Run unit and integration tests |
| `pnpm test:watch` | Run tests in interactive watch mode |

---

## 5. Development Guidelines & Code Standards

- **TypeScript Strict Mode**: All TypeScript configurations must have `"strict": true` enabled.
- **Async Execution**: Video processing tasks must never block HTTP request threads. Always dispatch long-running tasks to the background worker queue.
- **Error Handling**: Use structured error handling. Always catch and wrap external API errors (LLM providers, social platforms, storage) with descriptive context.
- **Logging**: Use structured JSON logging (e.g., Pino) in production, pretty logging in local development. Never log sensitive tokens or user passwords.
