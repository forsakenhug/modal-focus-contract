const containsFocus = dialog => dialog.evaluate(node => node.contains(node.ownerDocument.activeElement));

export async function assertModalFocus(page, {
  dialog, open, close, restoreTo, steps = 3,
}){
  if (!Number.isInteger(steps) || steps < 1 || steps > 40) throw new RangeError('steps must be 1-40');
  const observed = [];
  // Open separately for each direction so one leak does not hide the other.
  for (const key of ['Tab', 'Shift+Tab']) {
    await open();
    await dialog.waitFor({state:'visible'});
    if (!await containsFocus(dialog)) observed.push('Initial focus outside dialog (' + key + ' trial)');
    for (let i = 1; i <= steps; i++) {
      await page.keyboard.press(key);
      if (!await containsFocus(dialog)) {
        observed.push(key + ' step ' + i + ' left dialog');
        break;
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
