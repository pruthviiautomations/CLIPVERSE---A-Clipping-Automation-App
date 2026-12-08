# Contributing to CLIPVERSE

Thank you for your interest in contributing to **CLIPVERSE** — the AI-Powered Short-Form Content Automation Platform! We welcome contributions, bug reports, and enhancements.

To ensure consistency and quality across the codebase, please review this guide before submitting work.

---

## Code of Conduct

By participating in this project, you agree to abide by our [Code of Conduct](CODE_OF_CONDUCT.md). Please report unacceptable behavior to the project maintainers.

---

## Development Process

### 1. Issue First
Before beginning work on any major feature or non-trivial change, please open an issue or comment on an existing issue to discuss the approach with maintainers.

### 2. Branching Strategy
- **`main`**: Production-ready, locked branch. Do not push directly to `main`.
- **`develop`**: Active development and integration branch.
- **`feature/<short-description>`**: For new features.
- **`fix/<issue-number>-<short-description>`**: For bug fixes.
- **`docs/<short-description>`**: For documentation-only improvements.

Branch names should be lowercase and hyphen-delimited (e.g., `feature/video-segmentation`).

### 3. Local Setup
1. Clone the repository:
   ```bash
   git clone https://github.com/pruthviiautomations/CLIPVERSE---A-Clipping-Automation-App.git
   cd CLIPVERSE---A-Clipping-Automation-App
   ```
2. Checkout the integration branch:
   ```bash
   git checkout develop
   ```
3. Copy environment template:
   ```bash
   cp .env.example .env
   ```
4. Install dependencies using **pnpm**:
   ```bash
   pnpm install
   ```

---

## Git Commit Guidelines

CLIPVERSE strictly follows the [Conventional Commits](https://www.conventionalcommits.org/) standard.

### Commit Format:
```text
<type>(<scope>): <short description in imperative mood>

[optional longer body explaining context and rationale]

[optional footer(s), e.g., Closes #12]
```

### Commit Types:
- `feat`: A new feature
- `fix`: A bug fix
- `docs`: Documentation changes
- `refactor`: Refactoring code without functional changes
- `test`: Adding or updating test suites
- `chore`: Tooling, build config, dependency updates
- `perf`: Performance optimization

### Commit Rules:
- Keep commits focused and atomic.
- Ensure every commit builds and passes all tests.
- Never commit secrets, credentials, or `.env` files.
- Never force push to shared branches.

---

## Quality & Verification Checklist

Before opening a pull request, ensure:
1. `pnpm type-check` passes without errors.
2. `pnpm lint` reports zero errors or warnings.
3. Automated unit and integration tests run and pass (`pnpm test`).
4. Diff is clean and touches only relevant files.
5. All relevant documentation in `docs/` and `README.md` is updated.
6. New UI keeps keyboard focus visible and passes the checks in [ACCESSIBILITY.md](ACCESSIBILITY.md).

---

## Submitting a Pull Request (PR)

1. Push your branch to GitHub.
2. Open a Pull Request targeting the `develop` branch (or `main` if no `develop` branch is active).
3. Fill out the Pull Request template completely.
4. Link any related issues (e.g., `Resolves #42`).
5. Ensure continuous integration (CI) workflows pass.
6. Address feedback from code reviews promptly.

---

## License Confirmation

The project license is confirmed with the repository owner. By contributing to CLIPVERSE, you agree that your contributions will be licensed under the project's designated license once established.
