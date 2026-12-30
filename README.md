# Modal Focus Contract

A bounded Playwright test helper for dialog keyboard behavior. It checks focus on open, tests Tab and Shift+Tab in separate openings, and optionally checks focus restoration after close. It can catch a dialog that declares `aria-modal` but still lets the keyboard focus escape.

```js
import { assertModalFocus } from './modal-focus-contract.mjs';

await assertModalFocus(page, {
  dialog: page.getByRole('dialog', { name: 'Shortcuts' }),
  open: () => page.getByRole('button', { name: 'Shortcuts' }).click(),
  close: () => page.keyboard.press('Escape'),
  restoreTo: page.getByRole('button', { name: 'Shortcuts' }),
  steps: 6,
});
```

Test: `npm ci && npx playwright install chromium && npm test`. Set `MODAL_BROWSER=msedge` to run the fixtures with installed Edge instead.

This does not implement a focus trap. Choose enough steps to cross the boundary of your fixture. The helper checks same-document DOM focus and does not certify accessibility, screen-reader behavior, pointer blocking, browser chrome or cross-frame focus. Reference: [W3C modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).

Optional `tabOrder`: a list of locators in expected forward order, **starting
with the element expected to receive focus on each opening**. This verifies
the exact cycle rather than just containment; a trap that keeps the keyboard
stuck on one button now fails. Pass a separately chosen list for each dialog
mode when different actions are visible. The default number of steps becomes
the list length (one complete wrap in each direction). Explicit steps must be
at least that length.

    tabOrder: [page.getByRole('button', {name: 'Play online'}), page.getByRole('button', {name: 'Copy details'})]

The isolated browser fixture exercises both file: and http: documents with
different visible actions, and checks a broken hidden target and a stuck trap.
