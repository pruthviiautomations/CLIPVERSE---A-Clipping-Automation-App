# CLIPVERSE — Accessibility

CLIPVERSE is used on phones, often one-handed, and the same React bundle runs in
the browser and inside the Android WebView. This document records what the
interface actually does today, the measured colour contrast, and the gaps we
know about. It is a working document, not a claim of full conformance.

**Target:** WCAG 2.2 level AA for the web/Android UI, with the honest exceptions
listed under [Known gaps](#known-gaps).

---

## 1. What is implemented

### Semantics and structure

- One `<main>` landmark per screen (`apps/web/src/components/layout/AppShell.tsx`) with a **Skip to content** link as the first focusable element.
- Desktop navigation and the mobile tab bar are `<nav>` landmarks with distinct labels (`Sections`, `Primary`).
- Interactive elements are real `<button>`, `<a>` and `<input>` elements; clickable `<div>`s are not used for primary actions.
- The assistant is a `role="dialog"` with `aria-modal="true"`, a labelled close button, `Escape` to dismiss, and focus moved into the question field when it opens (`apps/web/src/components/SetupAssistant.tsx`).
- Icon-only controls carry `aria-label`s (assistant launcher, notification bell, revoke/restore, make admin, close, copy).
- The update banner is a polite live region (`role="status"`, `aria-live="polite"`) so a background check announces itself without stealing focus, and its dismiss button is labelled.
- Settings toggles are real `role="switch"` buttons with `aria-checked` and an accessible name, not styled checkboxes or clickable divs.
- The Account panel's switch/sign-out confirmation is a `role="dialog"` with `aria-modal="true"`, `Escape`, and explicit Cancel/confirm buttons; the destructive choice is described in text.
- Social sign-in buttons combine the provider mark with the words "Continue with Google/GitHub"; colour is never the only label. Google and GitHub marks are `aria-hidden` decoration.

### Keyboard

- Every control is reachable with `Tab`, in DOM order, and activatable with `Enter`/`Space`.
- A visible focus ring is always drawn, never removed without replacement:

  ```css
  :focus-visible {
    outline: 2px solid rgba(198, 246, 60, 0.6);
    outline-offset: 2px;
  }
  ```

- Form fields are single-control forms: `Enter` submits, `Escape` closes the assistant.

### Contrast (measured, not estimated)

Ratios are computed from the design tokens in `apps/web/tailwind.config.js`
against the three surfaces the UI uses. Normal text needs **4.5:1** (AA).

| Token | Hex | on `#08090A` | on `#101112` | on `#16181A` | Verdict |
|---|---|---|---|---|---|
| `text.primary` | `#F7F8F5` | 18.69 | 17.73 | 16.70 | AAA |
| `text.secondary` | `#A1A1AA` | 7.78 | 7.38 | 6.95 | AAA |
| `text.muted` | `#82828B` | 5.23 | 4.96 | 4.68 | AA |
| `brand.accent` | `#C6F63C` | 15.80 | 14.99 | 14.11 | AAA |
| `brand.accent-soft` | `#DCFF7A` | 17.68 | 16.77 | 15.79 | AAA |
| `status.success` | `#4ADE80` | 11.44 | 10.85 | 10.22 | AAA |
| `status.warning` | `#FBBF24` | 11.94 | 11.32 | 10.66 | AAA |
| `status.error` | `#F87171` | 7.20 | 6.83 | 6.44 | AA |
| `status.info` | `#60A5FA` | 7.84 | 7.43 | 7.00 | AA |
| `brand.blue` | `#5B8DEF` | 6.17 | 5.85 | 5.51 | AA |
| black on accent | `#0A0B05` on `#C6F63C` | 15.66 | — | — | AAA |

`text.disabled` (`#52525B`, 2.30–2.58:1) is reserved for genuinely disabled
controls, which WCAG 2.2 exempts. It must never carry information that is the
only way to complete a task.

### Motion and media

- `prefers-reduced-motion: reduce` collapses animations and transitions to
  ~0 ms (`apps/web/src/index.css`).
- The app has no autoplaying audio or video.
- The walkthrough video has burned-in captions and no spoken narration, so it is
  usable with sound off (and has no audio track to caption).

### Text and layout

- Layout is mobile-first: the primary target is a 360–412 px phone viewport, and
  wide content is stacked into cards instead of horizontally scrolling tables.
- Body copy is at least 12 px; primary actions and inputs are 14–16 px.
- Browser zoom is not blocked (no `user-scalable=no` / `maximum-scale` in the
  viewport meta), so text can be enlarged.

---

## 2. Known gaps

These are real and tracked, not hidden:

1. **Focus trap in the assistant panel and account dialogs.** `Escape` closes
   them and focus starts inside, but `Tab` can still reach the page behind the
   dialog.
2. **Icon-only buttons are ~32–36 px.** That clears the WCAG 2.2 AA minimum
   (24 px) but is below the 44 px recommended for touch. Primary actions are
   full-height pills and are fine.
3. **Charts rely on colour and a legend.** There is no data-table alternative or
   pattern fill for the platform breakdown on Overview/Analytics.
4. **Small meta labels (10–11 px).** Uppercase labels and timestamps meet
   contrast, but the size is below comfortable reading for low-vision users.
5. **No automated accessibility checks in CI.** There is no `axe`/Lighthouse
   gate yet, so regressions are caught by review only.
6. **No manual screen-reader pass recorded.** TalkBack (Android) and
   NVDA/VoiceOver have not been verified against a live build; the ARIA usage is
   review-verified only.
7. **Google Fonts** (`Inter`, `Inter Tight`) are loaded from a CDN; if they fail
   the UI falls back to system fonts, which keeps it readable but changes
   metrics.

---

## 3. How to verify locally

```bash
pnpm --filter @clipverse/web dev      # http://localhost:5173
```

- **Keyboard:** unplug the mouse. `Tab` from the top: the first stop must be
  *Skip to content*. Every button must show the lime outline. Open Settings →
  Account and confirm `Escape` closes the sign-out dialog.
- **Updates:** run `git log -1 --format=%h` and compare it with the short commit
  shown under Settings → App updates.
- **Zoom:** browser zoom to 200 % and 400 %; nothing may clip or overlap.
- **Motion:** enable *Reduce motion* in the OS and reload; the fade/slide
  animations should disappear.
- **Android:** `Settings → Accessibility → TalkBack`, then walk the bottom tab
  bar and the Setup screen. Icon buttons should announce their label.
- **Contrast:** the table above is generated from the tokens; if you change a
  colour, recompute before merging.

---

## 4. Reporting an accessibility issue

Open an issue with the `accessibility` label and include:

- Screen and input method (TalkBack, hardware keyboard, browser zoom).
- What you expected to hear/see, and what happened.
- The route (e.g. `/clips`) and, if possible, a screenshot.

Security-sensitive reports belong in [SECURITY.md](SECURITY.md).

---

## 5. Planned fixes

- [ ] Trap focus inside the assistant dialog and restore it on close.
- [ ] Raise icon-only controls to 44 × 44 px hit areas.
- [ ] Add a `sr-only` data table behind each chart.
- [ ] Add `axe-core` to CI for the built bundle.
- [ ] Record a TalkBack pass for Setup → Login → Overview → Clips.
