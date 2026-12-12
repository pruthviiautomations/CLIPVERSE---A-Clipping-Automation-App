# CLIPVERSE — Engineering Rules & Agent Collaboration Guidelines

This document establishes the mandatory engineering standards, Git workflow, security policies, and collaboration guidelines for CLIPVERSE. All contributors, human engineers, and AI coding agents (including Antigravity, Codex, OpenCode, and others) must strictly adhere to these rules.

---

## 1. Core Principles

- **Single Source of Truth**: This repository and its official documentation are the definitive source for architecture, patterns, and decisions.
- **Reliability First**: Never sacrifice stability, security, or reliability for development speed.
- **Mobile-First & Scalability**: Design user interfaces with mobile-first usability and build backends ready for distributed, asynchronous video processing workloads.
- **Deployability**: Keep the repository deployable and green at every stage. Never leave the main branch in a broken state.
- **Honesty & Integrity**: Never claim a check or test passed without executing it. Never fabricate results or conceal critical errors.

---

## 2. Git & Commit Protocol

Every commit must be purposeful, verified, and atomic.

### Commit Rules
1. **Milestone-Based Commits**: Commit each logically independent, successfully completed milestone.
2. **No Monolithic Dumps**: Never accumulate large piles of unrelated uncommitted changes.
3. **Working State Only**: Every commit must represent a working, understandable, and verifiable change. Never commit broken code.
4. **Pre-Commit Verification**: Run relevant compilation, linting, and automated tests before committing.
5. **No Secrets**: Never commit secrets, credentials, API keys, private tokens, certificates, or `.env` files.
6. **No History Rewrites**: Never force-push to `main` or rewrite shared history without explicit authorization.
7. **Status Checks**: Run `git status` and review `git diff` before and after every commit.
8. **Regular Remote Synchronization**: Push verified commits to the remote repository when authentication and network are available.

### Conventional Commit Format
All commits must follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

```text
<type>(<optional scope>): <description>

[optional body]

[optional footer(s)]
```

#### Allowed Types:
- `feat`: A new user-facing or platform feature
- `fix`: A bug fix
- `docs`: Documentation updates only
- `style`: Code style changes that do not affect code logic (formatting, white-space)
- `refactor`: Code changes that neither fix a bug nor add a feature
- `perf`: Performance improvements
- `test`: Adding or correcting tests
- `build`: Changes affecting build system or external dependencies
- `ci`: CI configuration files and scripts
- `chore`: Maintenance tasks, tooling configuration, repository housekeeping
- `revert`: Reverting a previous commit

---

## 3. Branch Management Strategy

CLIPVERSE follows a structured Git branching strategy:

- `main`: Production-ready, fully verified, stable code. Direct experimental commits are prohibited.
- `develop`: Primary integration branch for staging features and validating integration before production release.
- `feature/<name>`: New features, capabilities, or major enhancements (branched from `develop`).
- `fix/<issue-name>`: Routine bug fixes and defect resolution (branched from `develop`).
- `hotfix/<issue-name>`: Urgent, critical production patches (branched directly from `main` and back-merged to `develop`).

---

## 4. Mandatory Quality & Verification Checks

Before declaring any development milestone complete, run:

1. **Compilation & Type Safety**: Ensure zero TypeScript / compiler errors (`pnpm type-check` or `tsc --noEmit`).
2. **Linting & Code Style**: Verify lint rules pass with zero errors (`pnpm lint`).
3. **Automated Testing**: Run unit and integration test suites (`pnpm test`).
4. **Application Startup**: Verify that the application or affected service starts cleanly without runtime crashes.
5. **Secret Scanning**: Verify no sensitive credentials or keys were added to the staging area.
6. **Diff Inspection**: Review `git diff --cached` to confirm only intended files are included.
7. **Platform Constraints**: When running in constrained environments (such as Android/Termux), clearly document any checks that cannot be executed due to system boundaries.

---

## 5. Security Policies

- **Zero Secret Ingestion**: All sensitive credentials, tokens, and keys must reside in environment variables.
- **Service Key Isolation**: Backend service-role keys (e.g., Supabase service key, AWS secret access keys, AI provider tokens) must never be exposed to frontend bundles or client-side code.
- **Input Validation**: Sanitize and strictly validate all user input at application and API boundaries (e.g., with Zod).
- **Authentication & RBAC**: Apply robust authentication checks and least-privilege authorization policies on every endpoint.
- **Dependency Hygiene**: Regularly audit dependencies for vulnerabilities (`pnpm audit`). Avoid unvetted or unnecessary packages.
- **No Security Bypasses**: Never disable security controls, CORS validations, or SSL checks to "make something work."

---

## 6. AI Agent Collaboration Protocol

When multiple AI agents (Antigravity, Codex, OpenCode, Claude, etc.) work on CLIPVERSE:

1. **Read Before Writing**: Always read repository guidelines (`AGENTS.md`, `README.md`, `docs/ARCHITECTURE.md`) prior to modifying code.
2. **Preserve Existing Architecture**: Check existing implementations first. Do not introduce duplicate utilities or alternate frameworks.
3. **Never Silently Swap Stacks**: Do not change libraries or architectural patterns without explicit owner approval.
4. **Preserve Working Code**: Never strip functional features or remove components merely to simplify an implementation.
5. **Minimal Dependencies**: Do not introduce heavy or redundant dependencies.
6. **Respect Active Work**: Check `git status` before touching files. Never overwrite uncommitted changes or active work from another agent.
7. **Document Architecture**: Record decisions, schemas, and state flows in `docs/` as they evolve.
8. **Log Unfinished Tasks**: If an agent must stop before finishing a milestone, record outstanding work in `docs/ROADMAP.md` or a tracking file.

---

## 7. Documentation Maintenance Standard

Documentation is a first-class deliverable. Whenever code, APIs, architecture, or environment configurations change, update:

- `README.md`: High-level overview, quick start, prerequisites, and project status.
- `docs/ARCHITECTURE.md`: Technical design, system components, data flow, and pipeline specs.
- `docs/DEVELOPMENT.md`: Local setup guide, scripts, environment setup, and debugging.
- `docs/ROADMAP.md`: Milestones, priority queue, and progress tracking.
- `docs/SESSION_HANDOVER.md`: Session continuity state, last completed milestone, current task, modified files, test results, known errors, and exact next steps.
- `CHANGELOG.md`: Chronological record of additions, fixes, and breaking changes.
- `.env.example`: Keep environment variable examples up to date whenever new config keys are added.

### 7.1 README Feature Sync Rule (Mandatory)

**Every time a new user-facing feature, tool, screen, integration, or capability is added and merged to `main` (via `develop` → PR → merge), the `README.md` must be updated in the same commit or PR to reflect it.**

Specifically:

1. **Features list** (`## ⚡ Key Features` section): Add a bullet describing the new capability in user language.
2. **Tech stack table** (`## 🛠️ Technology Stack`): Add new dependencies, services, or platforms if relevant.
3. **Architecture diagram/description** (`## 🏗️ System Architecture`): Update if the component map changes.
4. **Screenshots/GIFs/Walkthroughs**: Add or update media links if the feature has a visible UI.
5. **Getting Started / Setup**: Update if the feature changes prerequisites or setup steps.

**Enforcement:**
- CI check (future): `README.md` must be modified in any PR that adds `feat:` or `feat(*)` commits.
- Code review gate: Reviewers must verify `README.md` reflects the change before approval.
- No feature is "done" until the user can read about it in the README.

**Rationale:** The README is the single source of truth for what CLIPVERSE *does*. If it's not in the README, it doesn't exist for users, stakeholders, or future agents.

---

## 8. Standard Development Workflow

For every assigned task, execute this sequence:

```mermaid
flowchart TD
    A["1. Inspect Repository & Git Status"] --> B["2. Understand Requirements & Define Scope"]
    B --> C["3. Identify Affected Files"]
    C --> D["4. Branch Appropriately (feature/ or fix/)"]
    D --> E["5. Implement Milestone Incrementally"]
    E --> F["6. Run Quality Checks & Tests"]
    F --> G{"Passed Checks?"}
    G -- No --> H["7. Fix Issues & Retest"]
    H --> F
    G -- Yes --> I["8. Review Git Diff & Status"]
    I --> J["9. Create Conventional Commit"]
    J --> K["10. Push to Remote (when authenticated)"]
    K --> L["11. Update Documentation & Changelog"]
    L --> M["12. Report Status & Next Steps"]
```

---

## 9. Operating Safeguards

- Never execute destructive commands without owner confirmation (e.g., `git reset --hard`, `git push --force`, deleting shared branches or production databases).
- Never install global or system-level packages without explicit user permission.
- Package manager of choice for Node.js projects is **pnpm**.
- Ask for confirmation before onboarding paid APIs, external cloud infrastructure, or billing-tied services.

---

## 10. SESSION HANDOVER PROTOCOL

### At the end of every development session:

1. Commit all validated, logically complete changes.
2. Push commits to GitHub when safe.
3. Update `CHANGELOG.md`.
4. Update `docs/ROADMAP.md`.
5. Update `docs/SESSION_HANDOVER.md` with:
   - Last completed milestone.
   - Current development task.
   - Files modified.
   - Tests performed and results.
   - Known errors.
   - Exact next steps.
6. Never claim unfinished work is complete.

### At the beginning of every new session:

1. Fetch GitHub changes.
2. Compare local and remote files.
3. Read `docs/SESSION_HANDOVER.md`.
4. Preserve local uncommitted work.
5. Resume from the documented next step.
