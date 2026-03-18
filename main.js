import './style.css'
import CryptoJS from 'crypto-js'

const CONFIG = {
  apiKey: 'pr0fhXphkWuJKJIWnj9F5mYRosTjUjkVnUDNbSZxVstTqrkg8wfodzD0Z1f5CLvp',
  apiSecret: 'oMb9lXsWjhTtyuUWMyMNz3ILUWcVvKooXsl8VYCYYgamsZFUqDziBjHkXzNQhkXr',
  baseUrl: '/binance'
}

const contentEl = document.getElementById('dashboard-content')
const statusEl = document.getElementById('connection-status')
let currentPortfolioData = null; // Global store for AI access

async function fetchAllData() {
  try {
    updateStatus('Updating balances and market prices...', 'warning')
    
    // Fetch wallets, prices and 24h changes in parallel
    const [spot, funding, futuresUsdt, futuresCoin, margin, pricesData] = await Promise.all([
      fetchSigned('/api/v3/account').catch(e => ({ balances: [] })),
      fetchSigned('/sapi/v1/asset/get-funding-asset', 'POST').catch(e => []),
      fetchSigned('/fapi/v2/account').catch(e => ({ assets: [] })),
      fetchSigned('/dapi/v1/account').catch(e => ({ assets: [] })),
      fetchSigned('/sapi/v1/margin/account').catch(e => ({ userAssets: [] })),
      fetchPricesAndChanges()
    ])

    currentPortfolioData = { spot, funding, futuresUsdt, futuresCoin, margin, prices: pricesData.prices, changes: pricesData.changes };
    renderDashboard(currentPortfolioData)
    updateStatus('Connected - All data and prices updated', 'success')
  } catch (error) {
    console.error('Error fetching data:', error)
    renderError(error.message)
    updateStatus('Connection Error', 'danger')
  }
}

async function fetchPricesAndChanges() {
  try {
    const response = await fetch(`${CONFIG.baseUrl}/api/v3/ticker/24hr`);
    if (!response.ok) return { prices: {}, changes: {} };
    const data = await response.json();
    return data.reduce((acc, ticker) => {
      acc.prices[ticker.symbol] = parseFloat(ticker.lastPrice);
      acc.changes[ticker.symbol] = parseFloat(ticker.priceChangePercent);
      return acc;
    }, { prices: {}, changes: {} });
  } catch (e) {
    console.error('Price fetch error:', e);
    return { prices: {}, changes: {} };
  }
}

function updateStatus(text, type) {
  statusEl.innerHTML = `
    <div class="status-dot" style="background: var(--${type}); box-shadow: 0 0 10px var(--${type})"></div>
    <span>${text}</span>
  `
  statusEl.style.color = `var(--${type})`
}

function renderError(message) {
  contentEl.innerHTML = `
    <div class="error-msg">
      <h3 style="color: var(--danger)">Error Loading Data</h3>
      <p style="margin: 10px 0;">${message}</p>
      <button onclick="window.location.reload()" style="margin-top: 20px; padding: 10px 20px; border-radius: 8px; border: none; background: var(--accent-color); cursor: pointer; font-weight: bold;">Retry</button>
    </div>
  `
}

async function fetchSigned(endpoint, method = 'GET') {
  const timestamp = Date.now()
  const queryString = `timestamp=${timestamp}`
  const signature = CryptoJS.HmacSHA256(queryString, CONFIG.apiSecret).toString(CryptoJS.enc.Hex)
  
  const url = `${CONFIG.baseUrl}${endpoint}?${queryString}&signature=${signature}`
  
  const response = await fetch(url, {
    method: method,
    headers: {
      'X-MBX-APIKEY': CONFIG.apiKey
    }
  })

  if (!response.ok) {
    const text = await response.text()
    if (text.trim().startsWith('<')) {
      throw new Error('Proxy failed: Please ensure Vite server is running.')
    }
    if (response.status === 401 || response.status === 403) {
      console.warn(`Access denied for ${endpoint}.`);
      return {};
    }
    throw new Error(`API Error ${response.status}: ${text}`)
  }

  return await response.json()
}

function renderDashboard(data) {
  const spotBalances = (data.spot.balances || []).filter(b => parseFloat(b.free) > 0 || parseFloat(b.locked) > 0)
  const fundingBalances = (data.funding || []).filter(b => b.asset && (parseFloat(b.free) > 0 || parseFloat(b.locked) > 0 || parseFloat(b.freeze) > 0))
  const fUsdtBalances = (data.futuresUsdt.assets || []).filter(a => parseFloat(a.walletBalance) > 0)
  const fCoinBalances = (data.futuresCoin.assets || []).filter(a => parseFloat(a.walletBalance) > 0)
  const marginBalances = (data.margin.userAssets || []).filter(a => parseFloat(a.free) > 0 || parseFloat(a.locked) > 0)
  
  contentEl.innerHTML = `
    <div class="balance-hero">
      <p class="balance-label">Total Account Assets</p>
      <div class="balance-amount">Comprehensive Wallet</div>
      <p class="asset-locked">Spot • Funding • Futures • Margin • Prices LIVE</p>
    </div>

    <div class="tabs-container">
      <div class="tabs">
        <button class="tab-btn active" onclick="switchTab('spot')">Spot</button>
        <button class="tab-btn" onclick="switchTab('funding')">Funding</button>
        <button class="tab-btn" onclick="switchTab('f-usdt')">Futures USDT-M</button>
        <button class="tab-btn" onclick="switchTab('f-coin')">Futures Coin-M</button>
        <button class="tab-btn" onclick="switchTab('margin')">Cross Margin</button>
      </div>
    </div>

    <div id="spot-content" class="tab-content active">
      <div class="assets-grid">
        ${spotBalances.length > 0 ? spotBalances.map(asset => renderAssetCard(asset.asset, asset.free, asset.locked, 'Spot', 'Locked', data)).join('') : '<p class="empty-msg">No active assets</p>'}
      </div>
    </div>

    <div id="funding-content" class="tab-content">
      <div class="assets-grid">
        ${fundingBalances.length > 0 ? fundingBalances.map(asset => renderAssetCard(asset.asset, asset.free, (parseFloat(asset.locked || 0) + parseFloat(asset.freeze || 0)), 'Funding', 'Locked', data)).join('') : '<p class="empty-msg">No active assets</p>'}
      </div>
    </div>

    <div id="f-usdt-content" class="tab-content">
      <div class="assets-grid">
        ${fUsdtBalances.length > 0 ? fUsdtBalances.map(asset => renderAssetCard(asset.asset, asset.walletBalance, asset.unrealizedProfit, 'USDT-M', 'Unrealized PNL', data)).join('') : '<p class="empty-msg">No active assets</p>'}
      </div>
    </div>

    <div id="f-coin-content" class="tab-content">
      <div class="assets-grid">
        ${fCoinBalances.length > 0 ? fCoinBalances.map(asset => renderAssetCard(asset.asset, asset.walletBalance, asset.unrealizedProfit, 'Coin-M', 'Unrealized PNL', data)).join('') : '<p class="empty-msg">No active assets</p>'}
      </div>
    </div>

    <div id="margin-content" class="tab-content">
      <div class="assets-grid">
        ${marginBalances.length > 0 ? marginBalances.map(asset => renderAssetCard(asset.asset, asset.free, asset.locked, 'Margin', 'Locked', data)).join('') : '<p class="empty-msg">No active assets</p>'}
      </div>
    </div>
  `
}

function renderAssetCard(symbol, free, locked, type, lockedLabel = 'Locked', data = {}) {
  const isNegative = parseFloat(locked) < 0;
  const pair = `${symbol}USDT`;
  const price = data.prices[pair] || (symbol === 'USDT' ? 1 : null);
  const change = data.changes[pair] || 0;
  const usdtValue = price ? (parseFloat(free || 0) * price).toFixed(2) : 'N/A';
  
  const changeClass = change > 0 ? 'color: var(--success)' : change < 0 ? 'color: var(--danger)' : '';
  const changeIcon = change > 0 ? '↑' : change < 0 ? '↓' : '';

  return `
    <div class="asset-card">
      <div class="asset-header">
        <span class="asset-name">${symbol}</span>
        <div style="text-align: right">
          <span class="asset-symbol" style="display: block;">${type}</span>
          ${price && symbol !== 'USDT' ? `<span style="font-size: 0.75rem; ${changeClass}">${changeIcon} ${Math.abs(change).toFixed(2)}%</span>` : ''}
        </div>
      </div>
      <div class="asset-value">
        ${parseFloat(free || 0).toLocaleString(undefined, { maximumFractionDigits: 6 })}
        ${price ? `<span style="font-size: 0.8rem; color: var(--accent-color); display: block;">≈ $${usdtValue}</span>` : ''}
      </div>
      ${parseFloat(locked || 0) !== 0 ? `<div class="asset-locked" style="${isNegative ? 'color: var(--danger)' : ''}">${lockedLabel}: ${parseFloat(locked).toLocaleString()}</div>` : ''}
    </div>
  `
}

window.switchTab = (tabId) => {
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'))
  document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'))
  
  event.target.classList.add('active')
  document.getElementById(`${tabId}-content`).classList.add('active')
}

async function analyzePortfolioWithGrok() {
  const aiBtn = document.getElementById('ai-analyze-btn');
  const aiResponse = document.getElementById('ai-response');
  
  if (!currentPortfolioData) {
    aiResponse.innerHTML = '<p class="error-msg">Please wait until portfolio data is loaded.</p>';
    return;
  }

  aiBtn.disabled = true;
  aiBtn.innerText = 'Analyzing...';
  aiResponse.innerHTML = '<div class="ai-loading"><div class="spinner"></div><span>Grok is studying your portfolio and market news...</span></div>';

  try {
    const summary = {
      spot: currentPortfolioData.spot.balances.filter(b => parseFloat(b.free) > 0.0001).map(b => {
        const p = currentPortfolioData.prices[`${b.asset}USDT`] || 'N/A';
        return `${b.asset}: ${b.free} (Price: ${p})`;
      }),
      funding: currentPortfolioData.funding.filter(b => b.asset && parseFloat(b.free) > 0.0001).map(b => {
        const p = currentPortfolioData.prices[`${b.asset}USDT`] || 'N/A';
        return `${b.asset}: ${b.free} (Price: ${p})`;
      }),
      futures: [...currentPortfolioData.futuresUsdt.assets, ...currentPortfolioData.futuresCoin.assets]
                .filter(a => parseFloat(a.walletBalance) > 0).map(a => {
                  const p = currentPortfolioData.prices[`${a.asset}USDT`] || 'N/A';
                  return `${a.asset}: ${a.walletBalance} (Price: ${p})`;
                })
    };

    const prompt = `
      Strict Automation Directive: Analyze this Binance portfolio WITH REAL-TIME PRICES provided.
      Input Data:
      - Spot (Asset, Amount, Price): ${summary.spot.join(', ')}
      - Funding (Asset, Amount, Price): ${summary.funding.join(', ')}
      - Futures (Asset, Amount, Price): ${summary.futures.join(', ')}

      Format: Use only bullet points and headers. No conversational filler, no introductions, no closing remarks.
      Structure:
      ### Summary
      - Portfolio Balance: [Risk Level: Low/Mid/High]
      - Diversification: [Score 1-10]

      ### Market News (Today)
      - [Coin Symbol]: [Key News Point]

      ### Trade Signals
      - [Coin Symbol]: Action: [BUY/HOLD/SELL] | Entry: [Price] | Target: [Price] | SL: [Price]

      ### Alpha Tip
      - [One sentence market edge for today]
      
      Language: English. Strictness: 10/10. No emojis.
    `;

    const response = await puter.ai.chat(prompt, {
      model: 'x-ai/grok-4-1-fast',
      stream: true
    });

    aiResponse.innerHTML = '<div class="ai-response-text"></div>';
    const textContainer = aiResponse.querySelector('.ai-response-text');
    
    for await (const part of response) {
      if (part.text) {
        textContainer.innerText += part.text;
        aiResponse.scrollTop = aiResponse.scrollHeight;
      }
    }

  } catch (error) {
    console.error('AI Error:', error);
    aiResponse.innerHTML = `<p class="error-msg">Grok communication failed: ${error.message}</p>`;
  } finally {
    aiBtn.disabled = false;
    aiBtn.innerText = 'Update Analysis';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const aiBtn = document.getElementById('ai-analyze-btn');
  if (aiBtn) aiBtn.addEventListener('click', analyzePortfolioWithGrok);
});

fetchAllData()
setInterval(fetchAllData, 60000)
