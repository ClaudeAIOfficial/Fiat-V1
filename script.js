import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  LAMPORTS_PER_SOL
} from 'https://esm.sh/@solana/web3.js@1.95.3';

const CONFIG = {
  network: 'mainnet-beta',
  rpcUrl: 'https://api.mainnet-beta.solana.com',
  // Replace with your real token mint once $FAUCET is deployed.
  faucetMint: '',
  // Replace with your real treasury wallet. Until then, buy is blocked from sending funds.
  treasuryWallet: '',
  usdcMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  tokenDecimals: 6,
  displayPriceUsd: 0.00025,
  demoCoveragePercent: 22
};

const state = {
  provider: null,
  publicKey: null,
  connection: new Connection(CONFIG.rpcUrl, 'confirmed'),
  solUsd: null,
  activeTab: 'buy'
};

const $ = (id) => document.getElementById(id);
const els = {
  connectWallet: $('connectWallet'),
  walletBalance: $('walletBalance'),
  walletAddress: $('walletAddress'),
  connectionStatus: $('connectionStatus'),
  solPrice: $('solPrice'),
  networkLabel: $('networkLabel'),
  buySol: $('buySol'),
  sellToken: $('sellToken'),
  buyReceive: $('buyReceive'),
  buyUsd: $('buyUsd'),
  sellReceive: $('sellReceive'),
  sellUsd: $('sellUsd'),
  buyButton: $('buyButton'),
  sellButton: $('sellButton'),
  txBox: $('txBox'),
  mintStatus: $('mintStatus'),
  treasuryStatus: $('treasuryStatus'),
  coverageText: $('coverageText'),
  coverageBar: $('coverageBar'),
  jupiterStatus: $('jupiterStatus'),
};

function shortKey(key) {
  const value = typeof key === 'string' ? key : key?.toBase58?.() || '';
  return value ? `${value.slice(0, 4)}...${value.slice(-4)}` : 'Not set';
}

function setTx(message, type = 'info') {
  els.txBox.textContent = message;
  els.txBox.style.color = type === 'error' ? 'var(--red)' : type === 'success' ? 'var(--green)' : 'var(--muted)';
}

function getProvider() {
  if ('solana' in window && window.solana?.isPhantom) return window.solana;
  return null;
}

async function connectWallet() {
  const provider = getProvider();
  if (!provider) {
    setTx('Phantom wallet was not found. Install Phantom, then reload this page.', 'error');
    window.open('https://phantom.app/', '_blank');
    return;
  }

  try {
    const res = await provider.connect();
    state.provider = provider;
    state.publicKey = res.publicKey;
    els.connectWallet.textContent = shortKey(state.publicKey);
    els.connectWallet.classList.add('connected');
    els.walletAddress.textContent = shortKey(state.publicKey);
    els.connectionStatus.textContent = 'Wallet connected';
    setTx('Wallet connected. You can now prepare transactions.', 'success');
    await refreshBalance();
  } catch (err) {
    setTx(`Wallet connection rejected: ${err.message}`, 'error');
  }
}

async function refreshBalance() {
  if (!state.publicKey) return;
  try {
    const lamports = await state.connection.getBalance(state.publicKey);
    const sol = lamports / LAMPORTS_PER_SOL;
    els.walletBalance.textContent = sol.toFixed(4);
  } catch (err) {
    els.walletBalance.textContent = 'RPC error';
  }
}

async function fetchSolPrice() {
  try {
    const res = await fetch('https://price.jup.ag/v6/price?ids=SOL');
    const data = await res.json();
    state.solUsd = Number(data?.data?.SOL?.price || 0);
    if (!state.solUsd) throw new Error('No price');
    els.solPrice.textContent = `$${state.solUsd.toFixed(2)}`;
  } catch {
    state.solUsd = 150;
    els.solPrice.textContent = '~$150';
  }
}

function updateConfigStatus() {
  els.networkLabel.textContent = CONFIG.network === 'mainnet-beta' ? 'Mainnet' : CONFIG.network;
  els.mintStatus.textContent = CONFIG.faucetMint ? shortKey(CONFIG.faucetMint) : 'Add mint';
  els.treasuryStatus.textContent = CONFIG.treasuryWallet ? shortKey(CONFIG.treasuryWallet) : 'Add wallet';
  els.coverageText.textContent = `${CONFIG.demoCoveragePercent}%`;
  els.coverageBar.style.width = `${CONFIG.demoCoveragePercent}%`;
}

function updateQuotes() {
  const solAmount = Number(els.buySol.value || 0);
  const solUsd = state.solUsd || 150;
  const buyUsd = solAmount * solUsd;
  const faucetOut = buyUsd / CONFIG.displayPriceUsd;
  els.buyReceive.textContent = faucetOut > 0 ? `${faucetOut.toLocaleString(undefined, { maximumFractionDigits: 0 })} $FAUCET` : '— $FAUCET';
  els.buyUsd.textContent = buyUsd > 0 ? `$${buyUsd.toFixed(2)}` : '—';

  const sellAmount = Number(els.sellToken.value || 0);
  const usdcOut = sellAmount * CONFIG.displayPriceUsd;
  els.sellReceive.textContent = usdcOut > 0 ? `${usdcOut.toFixed(2)} USDC` : '— USDC';
  els.sellUsd.textContent = usdcOut > 0 ? `$${usdcOut.toFixed(2)}` : '—';
}

function requireWallet() {
  if (!state.provider || !state.publicKey) {
    setTx('Connect your Phantom wallet first.', 'error');
    return false;
  }
  return true;
}

function validateMainnetConfig() {
  if (!CONFIG.faucetMint || !CONFIG.treasuryWallet) {
    setTx('Mainnet config missing: add FAUCET_MINT and TREASURY_WALLET in script.js before enabling real fund movement.', 'error');
    return false;
  }
  return true;
}

async function buyFaucet() {
  if (!requireWallet()) return;
  if (!validateMainnetConfig()) return;

  const solAmount = Number(els.buySol.value || 0);
  if (!solAmount || solAmount <= 0) {
    setTx('Enter a valid SOL amount.', 'error');
    return;
  }

  try {
    els.buyButton.disabled = true;
    setTx('Creating SOL transfer transaction...');

    const treasury = new PublicKey(CONFIG.treasuryWallet);
    const tx = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: state.publicKey,
        toPubkey: treasury,
        lamports: Math.round(solAmount * LAMPORTS_PER_SOL)
      })
    );
    tx.feePayer = state.publicKey;
    const { blockhash } = await state.connection.getLatestBlockhash();
    tx.recentBlockhash = blockhash;

    const signed = await state.provider.signTransaction(tx);
    const sig = await state.connection.sendRawTransaction(signed.serialize());
    await state.connection.confirmTransaction(sig, 'confirmed');

    setTx(`Buy submitted: ${sig}`, 'success');
    await refreshBalance();
  } catch (err) {
    setTx(`Buy failed: ${err.message}`, 'error');
  } finally {
    els.buyButton.disabled = false;
  }
}

async function sellToUsdc() {
  if (!requireWallet()) return;
  if (!validateMainnetConfig()) return;

  const amount = Number(els.sellToken.value || 0);
  if (!amount || amount <= 0) {
    setTx('Enter a valid $FAUCET amount.', 'error');
    return;
  }

  try {
    els.sellButton.disabled = true;
    setTx('Requesting Jupiter route for $FAUCET → USDC...');

    const rawAmount = Math.round(amount * 10 ** CONFIG.tokenDecimals);
    const quoteUrl = new URL('https://quote-api.jup.ag/v6/quote');
    quoteUrl.searchParams.set('inputMint', CONFIG.faucetMint);
    quoteUrl.searchParams.set('outputMint', CONFIG.usdcMint);
    quoteUrl.searchParams.set('amount', String(rawAmount));
    quoteUrl.searchParams.set('slippageBps', '100');

    const quote = await fetch(quoteUrl).then(r => r.json());
    if (!quote?.routePlan?.length) throw new Error('No Jupiter route found. Add liquidity for $FAUCET first.');

    const swapRes = await fetch('https://quote-api.jup.ag/v6/swap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quoteResponse: quote,
        userPublicKey: state.publicKey.toBase58(),
        wrapAndUnwrapSol: true,
        dynamicComputeUnitLimit: true
      })
    }).then(r => r.json());

    if (!swapRes?.swapTransaction) throw new Error(swapRes?.error || 'Jupiter did not return a swap transaction.');

    const txBuffer = Uint8Array.from(atob(swapRes.swapTransaction), c => c.charCodeAt(0));
    const tx = Transaction.from(txBuffer);
    const signed = await state.provider.signTransaction(tx);
    const sig = await state.connection.sendRawTransaction(signed.serialize(), { skipPreflight: false });
    await state.connection.confirmTransaction(sig, 'confirmed');

    setTx(`Sell submitted: ${sig}`, 'success');
    await refreshBalance();
  } catch (err) {
    setTx(`Sell failed: ${err.message}`, 'error');
  } finally {
    els.sellButton.disabled = false;
  }
}

function setupTabs() {
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      $(`${tab.dataset.tab}Panel`).classList.add('active');
      state.activeTab = tab.dataset.tab;
    });
  });
}

async function init() {
  setupTabs();
  updateConfigStatus();
  await fetchSolPrice();
  updateQuotes();
  els.connectWallet.addEventListener('click', connectWallet);
  els.buyButton.addEventListener('click', buyFaucet);
  els.sellButton.addEventListener('click', sellToUsdc);
  els.buySol.addEventListener('input', updateQuotes);
  els.sellToken.addEventListener('input', updateQuotes);

  const provider = getProvider();
  if (provider) {
    try {
      const res = await provider.connect({ onlyIfTrusted: true });
      if (res?.publicKey) {
        state.provider = provider;
        state.publicKey = res.publicKey;
        els.connectWallet.textContent = shortKey(state.publicKey);
        els.connectWallet.classList.add('connected');
        els.walletAddress.textContent = shortKey(state.publicKey);
        els.connectionStatus.textContent = 'Wallet connected';
        await refreshBalance();
      }
    } catch {}
  }
}

init();
