const containsFocus = dialog => dialog.evaluate(node => node.contains(node.ownerDocument.activeElement));
const hasFocus = locator => locator.evaluate(node => node === node.ownerDocument.activeElement);

export async function assertModalFocus(page, {
  dialog, open, close, restoreTo, tabOrder, steps = tabOrder?.length ?? 3,
}){
  if (!Number.isInteger(steps) || steps < 1 || steps > 40) throw new RangeError('steps must be 1-40');
  if (tabOrder !== undefined && (!Array.isArray(tabOrder) || !tabOrder.length || tabOrder.length > steps
      || tabOrder.some(locator => typeof locator?.evaluate !== "function"))) {
    throw new RangeError("tabOrder must contain 1 to steps locators");
  }
  const observed = [];
  // Open separately for each direction so one leak does not hide the other.
  for (const key of ['Tab', 'Shift+Tab']) {
    await open();
    await dialog.waitFor({state:'visible'});
    if (!await containsFocus(dialog)) observed.push('Initial focus outside dialog (' + key + ' trial)');
    if (tabOrder && !await hasFocus(tabOrder[0])) observed.push("Initial focus did not match order index 0 (" + key + " trial)");
    for (let i = 1; i <= steps; i++) {
      await page.keyboard.press(key);
      if (!await containsFocus(dialog)) {
        observed.push(key + ' step ' + i + ' left dialog');
        break;
      }
      if (tabOrder) {
        const n = tabOrder.length;
        const index = key === "Tab" ? i % n : (n - i % n) % n;
        if (!await hasFocus(tabOrder[index])) {
          observed.push(key + " step " + i + " did not match order index " + index);
          break;
        }
      }
    }
    await close();
    await dialog.waitFor({state:'hidden'});
    if (restoreTo && !await restoreTo.evaluate(node => node === node.ownerDocument.activeElement)) {
      observed.push('Focus did not return to expected control (' + key + ' trial)');
    }
  }
  if (observed.length) throw Error(observed.join('; '));
}
