# Prompt for the pitch deck (paste into Gamma, Copilot in PowerPoint, Canva Magic Design, or ChatGPT)

---

Create a 10-slide, 16:9 hackathon pitch deck for **Bayanihan Circle**, a blockchain app built in a
3-hour sprint for the Cryptita x Stellar hackathon (Solara Collectives). The pitch is **3 minutes** followed by 2 minutes of Q&A,
so keep every slide to one idea, at most 3 short bullets or 25 words, and big visuals. Write **speaker notes** for every
slide (about 15–20 seconds of talking each, in Taglish: mostly English with natural Filipino words such as paluwagan,
hulog, tinakbuhan, bayanihan).

## Judging criteria the deck must clearly hit
- Problem relevance and impact (25%)
- Technical implementation and functionality (30%)
- Innovation and creativity (20%)
- UX and practicality (15%)
- Presentation and demo (10%)

## Brand and design
- Mood: warm, trustworthy, community ("bayanihan" spirit), modern fintech. Not kitschy, no stock photos of coins or rockets.
- Colors: deep navy `#0F1B3D` (text and dark slides), warm off-white `#FBF7EF` (background), sunny gold accent
  `#F5B700` (highlights and key numbers), green `#22A06B` (only for "paid" and "success"). Use at most 2 accents per slide.
- Fonts: **Fraunces** (headlines, serif), **Inter** (body), **JetBrains Mono** (addresses and code).
- Signature visual: a **ring of member avatars** around a central "pot". Paid members get a green ring segment, and the next
  recipient has a gold glow. Reuse this circle motif on the title, solution and demo slides.
- Generous whitespace, 16px rounded cards, soft shadows, one big number or one visual per slide.

## Slides

**1. Title**
- "Bayanihan Circle"
- Tagline: "Paluwagan na hindi ka tatakbuhan." (A savings circle no one can run off with.)
- Sub: "Rotating savings on Stellar, powered by a Soroban smart contract"
- Team name, members, and "Cryptita x Stellar Hackathon"
- Visual: the avatar ring with a glowing gold pot in the middle.

**2. The problem**
- Headline: "Paluwagan runs on trust and a notebook."
- Bullets: Organizers or early recipients run off with the pot ("tinakbuhan"). Records get lost or disputed, and nobody
  can prove who paid. Groups can't grow beyond people who already trust each other.
- Visual: a torn notebook ledger with crossed-out names versus an empty pot.
- Note to the generator: leave a placeholder "[source: add a statistic on paluwagan usage or the unbanked in PH]". Do NOT invent numbers.

**3. Who we help**
- Filipino families, sari-sari store owners, employees, OFW groups, and cooperatives who already save through paluwagan
  to pay for tuition, capital, and emergencies, often without bank access.
- Visual: 3 simple persona cards (Aling Nena, sari-sari owner; Mang Tonyo, tricycle driver; Ate Joy, OFW).

**4. Our solution**
- Headline: "Same paluwagan. No middleman holding the money."
- 3 steps with icons: 1) **Bumuo ng circle**: set the hulog (contribution) and the payout order. 2) **Maghulog bawat round**:
  each member pays from their own wallet. 3) **Kusang payout**: when the last member pays, the contract sends the full pot
  to that round's member automatically, in the same transaction.
- Key line: "Nobody, not even the organizer, can withdraw early."

**5. Live demo (the hero slide)**
- Big screenshot placeholder: "[screenshot: circle detail with the avatar ring, coin animation and payout toast]"
- Callouts around the screenshot: "Connect any Stellar wallet (Stellar Wallets Kit)", "Green = paid this round",
  "Gold = gets the pot next", "Live activity feed with on-chain tx links", "English / Tagalog toggle".
- Speaker notes: describe the live flow. Click Quick demo circle, then Auto-play round. Watch the coins fly into the pot, then the pot flies to
  the recipient with confetti, then open the tx on stellar.expert.

**6. How it works (technical)**
- Simple architecture diagram, left to right: **User wallet** (Freighter, xBull, Albedo, Lobstr, Hana, Rabet via Stellar Wallets Kit)
  → **React + Vite web app** (Stellar JS SDK 17) → **Soroban smart contract on Stellar Testnet** → **Native XLM token
  contract** (holds and pays the pot).
- Contract functions in a mono-font card: `create_circle`, `contribute`, `get_circle`, `latest_circles`.
- Rules enforced on-chain: 2–12 unique members, order = payout order, each member pays once per round, wallet signature
  required for every action, 9 clear error codes.

**7. Proof it works**
- Big checklist style:
  - 6/6 contract unit tests passing (full cycle, auth, double-pay, outsiders, validation)
  - Deployed and live on Stellar Testnet: contract `CBVJXIGB…AYZVT`
  - Demo circle completed on-chain: 3 rounds, 3 automatic payouts, every member broke even
  - Independent QA loops: build, on-chain state, negative cases and security checks all passed
- Visual: QR code placeholder "[QR: https://stellar.expert/explorer/testnet/contract/CBVJXIGBAP6AGWHX4GF2P777BWQ74TF6NZXVACOU6TWZ5SYCYMMAYZVT]"

**8. Why Stellar**
- Fees are a fraction of a centavo, so even a ₱50 hulog makes sense.
- About 5-second settlement, so the payout arrives right after the last hulog.
- Works with XLM today and stablecoins (USDC) next. Stellar anchors can cash out to PH banks and e-wallets.
- Visual: 3 icon tiles.

**9. Business model and roadmap**
- Revenue: a small 0.5–1% fee on each payout. Partner channels: cooperatives, OFW communities, employee groups.
- Roadmap timeline: **Now**: XLM circles on testnet. **Next**: USDC circles and GCash/bank cash-out via anchors.
  **Later**: SMS reminders, late-payment protection, and an on-time hulog history as a credit record for the unbanked.

**10. Close / ask**
- Headline: "Bayanihan, now with a contract you can trust."
- 1 line recap: "Paluwagan without tinakbuhan: transparent, automatic, and open to anyone with a phone."
- Links: "[live demo link: Vercel URL]", "[GitHub: https://github.com/Shibo326/cryptita-x-stellar]"
- "Salamat! Questions?"

## Q&A appendix (2 hidden backup slides)
- **"What if a member doesn't pay?"** The round waits, and the pot only goes out when everyone has paid, so nobody loses money already paid in.
  Late-payment handling (deadlines, collateral, reputation) is on the roadmap.
- **"Why blockchain and not an app with a database?"** With a database, someone still holds the money and can edit the records. Here the
  contract holds the funds and the rules, and anyone can verify every hulog and payout.
- **"Is it safe?"** Every action needs the member's own wallet signature. The contract rejects outsiders, double payments, and
  changes after a circle is complete. This is testnet today, and an audit comes before mainnet.

## Output rules
- Don't invent statistics, user numbers, or partner logos. Use clearly marked placeholders instead.
- Keep the contract ID and links exactly as written above.
- Every slide gets speaker notes, and the notes total about 3 minutes.
