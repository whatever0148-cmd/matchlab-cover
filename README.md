# MatchLab

A sponsor wants to cover processing fees so every ringgit of a gift reaches a shelter. How can the shelter keep that promise when the next gift costs one sen more than the remaining reserve?

MatchLab demonstrates the decision with Milo, a fictional dog recovering from a leg injury at Cedar Lane Rescue. **No real funds move.** There is no payment form, real sponsor, charity affiliation or tax receipt.

## Try the one-sen test

1. Open [the browser sandbox](https://whatever0148-cmd.github.io/matchlab-cover/) in a browser. From a downloaded copy, open the file directly. No setup is required.
2. Open **Sponsor desk** and select **Test 1 sen short**. The gift page opens with RM 50 selected.
3. Select **Review gift**. The fee would be RM 1.80. With only RM 1.79 available, the donor must explicitly agree to an ordinary gift that leaves RM 48.20 for care.
4. Choose **Edit gift**, then **Sponsor desk** and **Top up 1 sen**. Return to **Give** and review again. The sponsor now covers RM 1.80 separately. Confirm the simulated gift.
5. In **Receipts**, download the record or export the CSV. Reverse the gift to check that its processing fee remains spent. **Reset demo** restores the initial budget and clears sample receipts.

## How it works

The budget starts at RM 300 with RM 100 in fixed costs. Processing costs are illustrative, at 3% rounded half up to whole sen plus 30 sen per transaction. The available balance subtracts fixed costs and every sponsor-paid processing charge, including fees on reversed gifts. A unique receipt ID prevents repeat settlement. If the budget changes before confirmation, the donor must review refreshed terms.

Use **Sponsor desk** to compare recent weekly fees and reserve rules. Import synthetic records following [sample-gifts.csv](sample-gifts.csv), using dates within the displayed window. Each row represents one gift. The largest of four prior weekly totals can tie up more cash than their mean. Neither statistic guarantees future coverage. The checkout enforces the actual balance independently.

## Two ways to run

- **Static browser demo.** The self-contained docs/index.html includes the photo, styles and scripts. It works without a server and can be served directly from the docs directory. Receipts stay in the current browser profile and origin. Storage restrictions may limit them to the current session. A shared device may retain previous demo data. Only use fictional amounts. The static demo does not sync across devices or authenticate users. Regenerate it with `python3 build_static.py`.
- **Local server.** From the extracted directory run `python3 server.py --open` using Python 3 on macOS or Linux. The server binds to loopback and stores a temporary SQLite ledger shared across tabs. Run `python3 -B -m unittest -v` for the backend checks. Stop the server with Ctrl+C. Keep the Python service local.

## Reproduce the analysis

Open [MatchLab.ipynb](MatchLab.ipynb) in a Python 3 notebook environment with NumPy and run all cells in order. It embeds its inputs and needs no network or credentials. The notebook keeps historical US dollar and euro amounts separate. The checkout uses a separate fictional RM example.

- [Gneezy, Keenan and Gneezy (2014)](https://doi.org/10.1126/science.1253932) studied campaign overhead. The [Harvard Dataverse field file](https://doi.org/10.7910/DVN/27366) used in the notebook is identified there as CC0. Covering card fees alone is a narrower intervention.
- Nine open-source projects supplied historical contribution amounts through the [Open Collective public API](https://graphql-docs-v2.opencollective.com/). The notebook includes amounts grouped by week without donor identities. These records test forecasting behavior, not shelter conversion.
- [Cat Heroes](https://opencollective.com/cat-heroes) supports stray cats in Thessaloniki. Section 5 replays 164 public contribution credits totaling €3,373 over 104 evaluation weeks. At the illustrative tariff, the four-week maximum left 15 weeks short versus 32 for the mean. The adaptive rule missed 23 weeks and left €153.98 less idle reserve than the maximum. These are simulated charges on historical receipts from one project. No endorsement, collaboration or increase in giving is implied.
- Milo’s portrait was generated with OpenAI for this fictional demo. No real shelter gave permission to solicit funds. External sources retain their respective terms. No redistribution rights beyond those terms are asserted.

## Optional anonymous usability study

Open [the separate study](https://whatever0148-cmd.github.io/matchlab-cover/study/) or [its local page](docs/study/index.html). Volunteers compare a simulated gift with sponsor coverage against ordinary giving through randomized assignment. Each person sees one version. The browser records the version, simulated choice, completion and comprehension results locally. A participant may stop or delete the session. No records are automatically sent to the organizer. The exercise measures understanding and hypothetical choices. It cannot establish actual revenue.

## Validation plan

Before a real pilot, obtain shelter and sponsor consent, verify available funds, integrate a payment provider and implement access control, audit logs and fraud handling. Compare donor completion, net funds per visitor, reversals and reserve shortfalls against ordinary giving. Account for every eligible visitor and measure later giving separately. Current tests cover software behavior. They do not establish additional revenue.
