# Narration script (Version B, AI narrator)

Spoken by a free, offline text-to-speech voice (Kokoro, voice `af_heart`), about 140 words a minute.
The narrator speaks about Sayed in the third person. It never says "I" and does not pretend to be him.
Every fact below is already on sayedasif.com. `scripts/make-narration.mjs` reads this file: one `## Scene` block per scene,
one sentence per line.

## 1 Title
This is Sayed Asif, a software QA engineer.
He tests APIs, payments, and end-to-end flows with Playwright.

## 2 Background
Sayed has worked in QA since December 2024, on payment, CRM, and logistics platforms.
Alongside that work, he builds public test projects, so anyone can inspect the code, the tests, and the results.

## 3 The Razorpay project
One of those projects tests a payment checkout in Razorpay Test Mode.
The tests follow an order from creation, through payment signature verification, to the webhook, where the signature is checked with an H-MAC.
Then they confirm that the order ends up in the right state.
Thirty-four of the thirty-seven tests run in continuous integration, and here they are, passing.

## 4 A real bug
Testing found a real bug.
Valid webhooks were being rejected, because the body parser ran before the signature check.
The defect was in the demo app Sayed built as the test target.
He found the root cause, fixed it, and added regression tests so it cannot quietly come back.

## 5 How he works
His method is simple.
Agree the scope first.
Write Playwright tests.
Run them in CI.
Prove that the tests can fail.
Then deliver a results report.

## 6 Call to action
If you need a second pair of eyes on your software, book a free fifteen-minute scoping call.
The link is on screen, and at sayedasif dot com.
