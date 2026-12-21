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
