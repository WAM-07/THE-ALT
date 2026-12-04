# Polygon Amoy setup: a complete beginner's guide

What this gives The ALT Ecosystem: the AI Identity Tokens (AITs) and the marketplace on a **public** test blockchain
that anyone can inspect on amoy.polygonscan.com. Everything here is free: test POL has no money value.
Time: about 45 to 60 minutes. You need Chrome, your phone (for sign-ins) and a pen and paper.

**Safety rules for the whole guide**

- Only install MetaMask from **metamask.io** (fake "MetaMask" extensions exist and steal wallets).
- This wallet is for testing only. Never send real money or real crypto to it.
- Your **recovery phrase** (12 words) and **private keys** are like passwords: never paste them in a chat
  (including Claude Code), an e-mail, a screenshot or a commit. They only go into your own PowerShell window and `.env`.
- Wallet addresses (starting with `0x`) are public; sharing those is fine.

You will collect five things. Keep them in a private note on your laptop (not in the repo):

| # | What | Looks like | Public? |
|---|---|---|---|
| 1 | Deployer address | `0x1234…` (42 characters) | yes |
| 2 | Relayer address | `0xabcd…` | yes |
| 3 | Alchemy Amoy URL | `https://polygon-amoy.g.alchemy.com/v2/…` | **no** (contains your API key) |
| 4 | Deployer private key | 64 letters/numbers, sometimes starting with `0x` | **no, secret** |
| 5 | Relayer private key | same | **no, secret** |

---

## Step 1. A separate Chrome profile (5 min)

This keeps the test wallet away from your normal browsing.

1. Open Chrome. Click your **profile picture** (top right, next to the ⋮ menu).
2. Click **Add** (or **+ Add Chrome profile**).
3. Click **Continue without an account**.
4. Name it **ALT Amoy**, pick a colour, click **Done**. A new Chrome window opens: do everything below in it.

## Step 2. Install MetaMask (5 min)

1. In the ALT Amoy window, go to **https://metamask.io/download** (type it yourself).
2. Click **Install MetaMask for Chrome**. It opens the Chrome Web Store page of MetaMask.
   Check that the publisher is **metamask.io** and it has millions of users.
3. Click **Add to Chrome**, then **Add extension** in the pop-up.
4. **Pin it:** click the **puzzle-piece icon** (Extensions) at the top right of Chrome, then the **pin** next to
   MetaMask. A fox icon now stays in the toolbar.

## Step 3. Create the wallet (10 min)

MetaMask opens a welcome tab by itself (if not, click the fox icon). The wording changes a little between versions.

1. Tick that you agree to the terms, then click **Create a new wallet**.
   (If it offers "Continue with Google/Apple", choose the option to use a **Secret Recovery Phrase** instead.)
2. Choose whether to share usage data (**No thanks** is fine).
3. **Create a password** (at least 8 characters). This only unlocks MetaMask on this computer. Tick the box, click
   **Create a new wallet**.
4. Click **Secure my wallet** (not "Remind me later").
5. Click **Reveal Secret Recovery Phrase**. **Write the 12 words on paper, in order.** Do not photograph or copy them.
6. Click **Next**, then fill in the missing words it asks for, and **Confirm**.
7. Click **Got it** / **Done** until you see the wallet with **Account 1**.

## Step 4. Make two accounts and name them (5 min)

1. Click the account name at the top (**Account 1 ⌄**).
2. Click **⋮** next to Account 1 (or "Account details") → **Rename** → type **ALT deployer** → save.
3. Click the account name again → **+ Add account or hardware wallet** → **Add a new Ethereum account**
   (in some versions just **+ Add account**) → name it **ALT relayer** → **Add account**.
4. **Copy the two addresses:** click an account to select it, then click the address under its name
   (`0x12…34` with a copy icon). Paste each into your private note as #1 (deployer) and #2 (relayer).

What they do: the **deployer** creates the contracts and becomes the governor (it can suspend an abusive AI) and the
treasury (it receives the 2.5% platform fee). The **relayer** pays the network fees for everyone's mints.

## Step 5. Add the Amoy test network (3 min)

1. In the same window, go to **https://chainlist.org**.
2. Turn on **Include Testnets** (a switch at the top).
3. In the search box type **Amoy**. Find **Polygon Amoy Testnet**, chain ID **80002**.
4. Click **Connect Wallet** → MetaMask pops up → select both accounts → **Connect**.
5. Click **Add to MetaMask** on the Amoy card → **Approve** → **Switch network**.
   MetaMask now shows "Polygon Amoy" (top left) and a balance of 0 POL.

If chainlist does not work: MetaMask → network menu (top left) → **Add a custom network** with
Network name `Polygon Amoy`, RPC URL `https://rpc-amoy.polygon.technology`, Chain ID `80002`, Currency `POL`,
Block explorer `https://amoy.polygonscan.com` → **Save**.

## Step 6. An Alchemy account and the Amoy URL (5 min)

Alchemy gives ALT a reliable connection to Amoy (and its own faucet, step 7).

1. Go to **https://dashboard.alchemy.com** → **Sign up** (Google sign-in is fine). Skip any survey questions.
2. Click **Create new app** (or **+ Create App**). Name: **ALT**.
3. Chain: **Polygon PoS**. Network: **Amoy** (or "Polygon Amoy"). Create it.
4. Open the app → **Endpoints** (or **API Key** / Network: Polygon Amoy) → copy the **HTTPS** URL that looks like
   `https://polygon-amoy.g.alchemy.com/v2/xxxxxxxx`. That is #3 in your note.

## Step 7. Free test POL (10 min, sometimes needs retries)

Needed: about **0.2 POL** for the deployer and **0.5 POL or more** for the relayer.

1. **Polygon faucet:** go to **https://faucet.polygon.technology** → choose **Polygon PoS (Amoy)** and **POL** →
   paste the **deployer** address (#1) → **Submit**. It may ask you to sign in with GitHub or X (Twitter) first.
   Repeat with the **relayer** address (#2). Some faucets allow one request per day per account.
2. If it refuses or gives too little, use any of:
   - **Alchemy faucet:** https://www.alchemy.com/faucets/polygon-amoy (sign in with the step-6 account);
   - **Chainlink faucet:** https://faucets.chain.link/polygon-amoy (connect MetaMask);
   - or send POL **from the deployer to the relayer** in MetaMask: select ALT deployer → **Send** → paste the relayer
     address → amount → **Continue** → **Confirm**.
3. Check: in MetaMask, each account shows its POL balance on Polygon Amoy (it can take a minute).

## Step 8. Export the two private keys (3 min)

1. MetaMask → account menu (**ALT deployer ⌄**) → **⋮** next to ALT deployer → **Account details**.
2. Click **Show private key** (or **Private keys**) → enter your MetaMask password → **hold** the button to reveal.
3. Copy it into your private note as #4. Do the same for **ALT relayer** (#5).

## Step 9. Deploy ALT's contracts to Amoy (5 min)

1. Make sure nothing of ALT is running in this window. Open **PowerShell** and go to the project:
   ```
   cd "C:\THE ALT"
   ```
2. Paste these lines one by one, with your values in the quotes (the values last only for this window):
   ```
   $env:AMOY_RPC_URL="<#3 the Alchemy URL>"
   $env:AMOY_DEPLOYER_PRIVATE_KEY="<#4 deployer private key>"
   $env:ALT_RELAYER_ADDRESS="<#2 relayer address 0x...>"
   $env:ALT_TREASURY_ADDRESS="<#1 deployer address 0x...>"
   npm run deploy:amoy -w @alt/contracts
   ```
3. It takes a minute and ends with a line `ALT_DEPLOYMENT {...}`. It writes
   `packages\contracts\deployments\amoy.json` (contract addresses only, which are public).
   If it says "insufficient funds", the deployer needs more test POL (step 7).
4. Close the PowerShell window (this forgets the keys).

## Step 10. Put the Amoy settings in `.env` (3 min)

Open `C:\THE ALT\.env` in Notepad. Add these lines at the **end** (if any of them already exists further up,
change that line instead; ALT uses the first one it finds):
```
CHAIN_RPC_URL=<#3 the Alchemy URL>
RELAYER_PRIVATE_KEY=<#5 relayer private key>
GOVERNOR_PRIVATE_KEY=<#4 deployer private key>
```
Leave `CHAIN_MODE` as it is (`local`); the saved demo keeps running on ALT's own chain. Save the file.

## Step 11. Tell Claude Code "done A6"

Claude Code then: commits `amoy.json`, checks the contracts on amoy.polygonscan.com, runs a trial on Amoy with
`npm run dev` (not your saved demo), and writes the results into the report and PROGRESS.md.
To use Amoy yourself later: set `CHAIN_MODE=amoy` in `.env` and run `npm run dev`; set it back to `local` and run
`npm run demo` for the saved demo.

---

## Problems

| Problem | Fix |
|---|---|
| MetaMask asks to "Connect with Google" | Choose the Secret Recovery Phrase option; it is simpler to recover. |
| Faucet: "insufficient balance on mainnet" or "already claimed" | Use another faucet from step 7, or wait 24 h. |
| Deploy: `insufficient funds for gas` | Get more test POL for the **deployer**. |
| Deploy: `HHE` / `configVariable` / `AMOY_RPC_URL` missing | A `$env:` line was skipped in this window; paste them again. |
| Deploy: `invalid private key` | Copy the key again; it must be the 64-character key (with or without `0x`), not the address. |
| I lost the recovery phrase | Not a problem for test POL: make a new wallet and repeat. |
