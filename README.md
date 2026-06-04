# Fiat Faucet dApp

This version is no longer just a landing page. It includes:

- Phantom wallet connection
- Solana balance reading
- SOL/USD price display through Jupiter
- Buy form that creates a SOL transfer transaction to your treasury wallet
- Sell form that requests a Jupiter `$FAUCET -> USDC` route
- USDC settlement framing for fiat-stable exits
- Responsive front-end for Vercel

## Important setup before real mainnet use

Open `script.js` and replace:

```js
faucetMint: '',
treasuryWallet: '',
```

with your real `$FAUCET` mint and treasury wallet.

The sell button only works when your token has real liquidity and Jupiter can find a route from `$FAUCET` to USDC.

## Run locally

```bash
npm install
npm run dev
```

## Deploy to Vercel

Upload this folder or connect the repo. Vercel will run `npm run build`.

## Fiat note

A browser dApp can settle users into USDC. Paying bank fiat requires a licensed off-ramp/KYC provider such as MoonPay, Coinbase Pay, Transak, Stripe Crypto, or another provider.
