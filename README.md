# TrustProbe

TrustProbe replays synthetic shopping journeys to show when a fee appeared, who selected a paid extra and whether tracking started after rejection.

**[Try the live demo — no installation](https://trustprobe-demo-omdesai69.vercel.app/Trust-Probe/)** · [60-second walkthrough](#60-second-walkthrough)

[Download TrustProbe.zip](https://github.com/omdesai69/Trust-Probe/releases/latest/download/TrustProbe.zip) · [SHA-256](https://github.com/omdesai69/Trust-Probe/releases/latest/download/TrustProbe.zip.sha256) · [Offline setup](#extracted-demo) · [Developer quick start](#developer-quick-start)

## Why did a ₹500 teapot cost ₹574?

The shop added ₹25 gift wrap by default and first disclosed ₹49 handling at review.
Showing handling earlier changes the price by **₹0**. Make wrap opt-in and leave it off to pay **₹549**.
Choose wrap yourself and the bill returns to **₹574**.

![Checkout replay showing the same ₹49 handling charge and gift wrap falling from ₹25 to ₹0](docs/checkout-replay.png)

## Three questions a final receipt can’t answer

- **When did the fee appear?** Compare the notices and itemized totals at product, cart and review.
- **Did the shopper choose the extra?** Replay the cart without it and check that both totals fall by the same amount.
- **What happened after Reject?** Look for configured tracking signals after confirmed rejection. Check that Accept makes those signals observable.

## 60-second walkthrough

1. Choose **[Try a checkout](https://trustprobe-demo-omdesai69.vercel.app/Trust-Probe/workspace.html#shop)**. Leave wrap selected. Choose **Add to cart** → **Review bill** → **Why did the price change?**
2. Select **Show handling upfront** and **Make gift wrap opt-in**. Choose **Replay checkout** and repeat without touching wrap. Compare the receipts.
3. Choose **Compare both checks**. Verify the item and amounts in each pair, tick the confirmation and choose **Check candidate**. Both checks resolve within scope.
4. Expand **Reproduce both checks locally** for the four inputs. Choose **Download HTML report** to keep a readable copy.

The bill reflects your choices. The comparison generates separate tests for fees and extras. Consent stays **Not requested**. To test it, open [Try it yourself](https://trustprobe-demo-omdesai69.vercel.app/Trust-Probe/workspace.html) → **Consent** → **Try a corrected version**.

## From a finding to a repeatable test

Edit a synthetic scenario in the Playground, inspect the receipts or event times behind each result, then replay the same inputs from the command line. A missing observation can block a release even when no issue was detected. Checks run locally without keys, paid APIs or a runtime AI service.

## Recorded shops and other examples

[FairKart](https://trustprobe-demo-omdesai69.vercel.app/Trust-Probe/FairKart.html) and [ShadyKart](https://trustprobe-demo-omdesai69.vercel.app/Trust-Probe/ShadyKart.html) are **recorded results**. In **Compare stores**, choose **Review** → **Remove protection** → **Restore original**. The ₹75.25 drop in cart and review comes from a single charge. **Show me what happened** opens the evidence.

**Try a fix** → **Gift wrap** → **Show the fix** replays a saved example. The [Playground](https://trustprobe-demo-omdesai69.vercel.app/Trust-Probe/workspace.html) runs new calculations in your browser.

## Extracted demo

Extract the entire runnable ZIP. With **Node 24.22.3**, run `node release/demo.mjs` from the extracted root. Open <http://127.0.0.1:4173/Trust-Probe/> and stop with Ctrl+C. No package install is needed.

Without Node, open `FairKart.html` or `ShadyKart.html` in `release/Trust-Probe/`. GitHub’s source archives omit the built demo. The label in `START.md` predates [publication](https://github.com/omdesai69/Trust-Probe/releases/tag/tp-045).

## Developer quick start

### Check a release

From the source root or the **Trust-Probe** folder inside the ZIP, use Node 24.22.3. No install required.

```sh
node scripts/check-release.ts --example B --report
```

Open the new report printed by the command. B clears all three checks. Try A for findings or C for a missing consent control. The same examples appear under **For developers** → **Check a release**.

| Gate exit | Meaning |
| --- | --- |
| 0 | No match within the requested scope. |
| 1 | Complete check with a suspected issue. |
| 2 | Missing evidence, unsupported input or error. Inspect individual findings too. |

Only a valid new result with exit 0 clears the gate. A [full browser audit](docs/MAINTAINERS.md#run-both-synthetic-audits-on-contained-linux) reports completion separately.

<a name="turn-this-into-a-test"></a><a name="check-your-own-evidence"></a><a name="use-an-authorized-application-test"></a>[Replay the four downloads](docs/DEVELOPERS.md#reproduce-the-checkout) · [Use your own evidence](docs/DEVELOPERS.md#check-your-own-evidence) · [Test an application change](docs/DEVELOPERS.md#use-an-authorized-application-test)

<a name="see-the-demo"></a><a name="run-the-in-memory-shop"></a><a name="contained-shop"></a>[Build from source](docs/DEVELOPERS.md#see-the-demo) · [Run the in-memory shop](docs/DEVELOPERS.md#run-the-in-memory-shop) · [Collect fresh browser observations on contained Linux](docs/DEVELOPERS.md#contained-shop)

### Run a developer check

<details>
<summary>Source examples and expected results</summary>

From the source root with Node 24.22.3 and npm 11.19.1, run `npm run demo:fix` before installing dependencies. It verifies six saved outcomes. The first line shows how the same bill can produce a different finding.

> Mug · suspected issue → no match within scope. Show ₹12.50 on the product page instead of at review. Both totals ₹337.50.

Run these independently. Expect exits 0, 1 and 0. The default wrap triggers the second finding.

```sh
npm run --silent check:fees -- examples/fees/upfront.json --report
npm run --silent check:extras -- examples/extras/default.json --report
npm run --silent check:consent -- examples/consent/after.json --report
```

[Fee mapping](docs/fees.md) · [Paid extras](docs/extras.md) · [Consent signals](docs/consent.md)

</details>

## Verification and limits

The [successful Linux job](https://github.com/omdesai69/Trust-Probe/actions/runs/52955162398/job/163954224060) tested [the tagged code](https://github.com/omdesai69/Trust-Probe/commit/5f45fbac8cb3ac41e8390339c5ca7ce32600f914) on a validation branch. Later documentation commits are outside that run. The ZIP was verified separately.

Use only sanitized synthetic tests you own or have permission to run. The [shop simulation](examples/shop/README.md) runs in memory without a browser. Fresh browser collection requires the Linux D4 isolation check. TrustProbe stops before ordering, cannot scan arbitrary sites and makes no legal determination.

[Release verification](docs/SUBMISSION.md) · [Developer guide](docs/DEVELOPERS.md) · [Maintenance](docs/MAINTAINERS.md) · [Architecture](ARCHITECTURE.md) · [Engineering evidence](evidence/README.md) · [MIT license](LICENSE) · [Notices](docs/NOTICES.md)
