---
status: DRAFT (unpublished)
working-title: "Debugging Flaky Autocomplete Dropdowns in Frappe/ERPNext Using Playwright Traces"
target-slug: /blog/debugging-frappe-autocomplete-playwright/
source-repo: Open83/ERPNext-QA-Automation @ 8990014
audience: QA engineers automating Frappe/ERPNext (or any Awesomplete-style autocomplete)
---

# Draft outline: Debugging a flaky Frappe autocomplete with Playwright

**[TODO] Retitle or find the evidence.** The title promises *traces*. The repository's write-up (`docs/root-cause-analysis.md`, `docs/engineering-finding.md`) describes the investigation from the timeout output and DOM inspection, not from a Trace Viewer session. `playwright.config.js` sets `trace: 'on-first-retry'` and `docs/ci-cd.md` says "Trace available", but no trace from the original failure exists (report artifacts expired, hosted instance is offline). Either (a) retitle to "...Using Playwright's Failure Output", or (b) reproduce the failure and capture a real trace first. Do not imply a trace was used.

## 1. The symptom
- Item-selection tests in Material Request, Quotation and Sales Order timed out waiting for autocomplete options to become visible, under CI load.
- Playwright's log showed the option resolving repeatedly as hidden (RCA: "25+ times over 15s").

## 2. What the DOM said
- `<div role="option">` was in the DOM and `aria-selected="true"` was set, but CSS kept it hidden. DOM present, not interactable.

## 3. The earlier pattern (from the RCA doc, not current code)
```js
// Fill input with item code
await itemInput.fill(itemCode);

// Wait for option to be visible
await this.page.locator('[role="option"]').first()
  .waitFor({ state: 'visible', timeout: 5000 });

// Click option (attempt to interact)
await optionElement.click();

// Silent catch masking the failure
.catch(() => {
  // If option wasn't visible, just press Enter
  await itemInput.press('Enter');
});
```
<sub>Source: `docs/root-cause-analysis.md`, "Initial Pattern". This is the documented earlier pattern; it is not in the current code.</sub>

## 4. Root cause (the two parts)
1. `fill()` sets the value without the key events Frappe's Awesomplete listens for, so the dropdown never opens properly.
2. The `.catch(() => press Enter)` turned the timeout into a pass that did not prove the intended item was selected. Tests passed while checking nothing.

## 5. The fix, as it exists in the repo
```js
// Use keyboard input to trigger Frappe's autocomplete event handlers
// Frappe's awesomplete library relies on keyboard events to show the dropdown
await itemCodeInput.type(searchText, { delay: 50 });

// Wait for listbox to be present (autocomplete rendering)
await this.page.locator('[role="listbox"]').first().waitFor({ state: 'attached', timeout: 10000 });
// ...
await itemCodeInput.press('ArrowDown');

// Get the selected item text from the now-focused option
const selectedOption = this.page.locator('[role="option"][aria-selected="true"]').first();
const selectedItemText = await selectedOption.textContent();
console.log(`Selecting item: ${selectedItemText?.trim()}`);

// Confirm selection with Enter
await itemCodeInput.press('Enter');
// ...
await this.page.waitForTimeout(500);
```
<sub>Source: `pages/material-request.page.js` lines 80-85, 89-97, 100 @ 8990014</sub>

- Real key events, a Locator wait for the listbox to be **attached** (not visible), keyboard selection, and no silent fallback.
- **[TODO]** `locator.type()` is deprecated in current Playwright (`pressSequentially()` is the replacement) and the step still ends with a fixed 500 ms `waitForTimeout`. State this as "what I would change next", as the case study page now does. Do not claim the fix is fully web-first.

## 6. Where Playwright traces fit (only if I can show it)
- **[TODO]** Reproduce on a live ERPNext instance, capture a trace of the old pattern, and show the Actions list, the repeated hidden check and the DOM snapshot. The hosted instance used before is offline (307 to Frappe Cloud signup, checked 12 and 14 Oct 2026), so this needs a new instance first.

## 7. What the fix did not cover (state it)
- Customer selection in the Quotation and Sales Order page objects still uses a different pattern (`fill()` then a visibility wait) and was not part of this investigation.
- CI was configured with retries, so a green run does not prove no test retried. Last green run: 4 Sep 2026, commit 8990014 (6 tests including the auth setup). A new run would fail at authentication until an instance exists.
- **[TODO]** the repo docs say "100% deterministic". I cannot support that; do not repeat it.

## 8. Takeaways
- If an element is in the DOM but "not visible", look at how the app decides to show it before adding timeouts.
- Real input events for widgets that depend on them.
- Never let error handling turn a failure into a pass. A passing test only counts if it exercised the intended path.

## Corrections to make in the ERPNext repo later (found 30 Nov 2026; I did not edit that repo)

Found while writing /blog/playwright-tests-that-cannot-fail/. Line numbers are at `8990014` unless stated.

- **The RCA's "Initial Pattern" snippet is a paraphrase, not repo code.** `docs/root-cause-analysis.md` ("Initial Pattern (Unreliable)") and `docs/engineering-finding.md` ("Symptom 2: Silent Failures") show `.catch(() => { ... await itemInput.press('Enter'); })`. That is not valid JavaScript (`await` inside a non-async arrow function) and no commit contains it as code: `git log -S"If option wasn't visible, just press Enter"` finds only the docs commit `8990014`. The comment actually in the code is "If autocomplete doesn't appear, try pressing Enter" (`setCustomer`, first appears in `4e13b0c`). Replace it with the real code below, or label it "simplified".
- **What the real code was.**
  - Item selection, `pages/quotation.page.js` at `4e13b0c` lines 157-163: `.waitFor({ state: 'visible' }).catch(() => {})` then `.click().catch(async () => { await input.press('Enter'); })`. Fixed for Quotation and Sales Order in `94d2045`.
  - Material Request never had an Enter fallback. Its old code (`94d2045` parent state) had a `try { input.fill } catch { itemCodeField.type }` fallback and `.catch(() => null)` on a hidden-wait. Fixed in `2fdd673`.
- **The Enter fallback is still in the repo.** `setCustomer` has `try { waitFor visible 3000; click } catch { input.press('Enter') }` in `pages/quotation.page.js` lines 91-99 and `pages/sales-order.page.js` lines 78-84. Present in the initial commit `4e13b0c`, unchanged at `8990014` and at `main` (`bd3846a`, 22 Oct 2026, which only changed `.github/workflows/playwright.yml`).
- **So these README/doc claims are too broad:** RCA "Remove silent error handlers", "NO silent catches on critical operations" and "No spurious Enter key fallbacks"; the case-study fix list "Remove the silent fallback". True for item selection, not for `setCustomer`. (Also still unsupported: "100% deterministic", see above.)
- **Specs:** `quotation-workflow.spec.js` and `sales-order-workflow.spec.js` call `setCustomer` and print "Step 3: Selected customer" unconditionally. Their only assertion is that the URL after save is not `/new`. The "Step 8: Verify amount calculation" step computes `expectedAmount` and never asserts it (quotation spec lines 57-59, sales order spec lines 50-52).
- **When the instance is back:** assert the customer field value after `setCustomer`; let the `catch` rethrow instead of pressing Enter; assert the amount. Then check whether a wrong or empty customer is stopped at save (ERPNext may reject it), which I could not determine.
- **Site pages already updated (30 Nov 2026):** `/projects/erpnext-qa-automation/` now scopes the "Remove the silent fallback" line to item selection and links the new post.

## Open gaps from the other drafts, now answered (30 Nov 2026)

- 01, "why WEB-007 fails when reverted": confirmed. `payload + 'X'` is not valid JSON, so with the router after `express.json()` the parser answers 400 before the route runs. `Expected: 401, Received: 400`.
- 03, "re-verify the ORDER-003 mutation test": re-run. Only the two `orderData` lines in `create-order` changed to take `req.body` values: CI-safe suite 34 of 34 passed. With a stubbed gateway so order creation succeeds, ORDER-003 fails (`Expected: 50000, Received: 1`).
