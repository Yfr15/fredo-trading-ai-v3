# Fredo Trading AI v3 — read-only OTC research dashboard

A responsive iPhone Safari dashboard with a **Node.js 18+ backend**. It displays 18 screenshot-identified OTC stock names, 5-second candles, MACD (12/26), Momentum (10), OsMA (MACD minus 9-period signal EMA), and UP/DOWN/WAIT research signals. It includes an autonomous simulated-trade engine with configurable stake, expiry, daily loss cap and consecutive-loss shutdown. No Pocket Option credentials, order placement, broker login, or live trading automation.

## Run locally

1. Install Node.js 18+ on a computer or hosting platform.
2. From this folder run `npm start` (no npm packages to install).
3. Open `http://127.0.0.1:3000` on that computer. For iPhone Safari, deploy the app to a trusted HTTPS host; `127.0.0.1` on the phone refers to the phone itself.
4. `npm test` validates the signal engine and candle ordering.

**Default mode is SIMULATED DEMO**, with synthetic prices for UI and indicator testing. The UI labels this prominently. Never treat simulated signals as market signals.

## Optional provider mode — not preconnected

The server has a generic read-only HTTPS JSON adapter interface. You must first obtain explicit permission and accurate documentation for your intended provider (e.g. OTCharts), implement/host a compatible adapter, verify symbol mapping and timestamp units, and confirm the data is legitimately accessible. This project **does not include a verified OTCharts endpoint or claim Pocket Option authorization**.

Set environment variables on the server (never in browser code):

- `DATA_MODE=provider`
- `PROVIDER_CANDLES_URL=https://YOUR_AUTHORIZED_ADAPTER/api/candles?symbol={symbol}`
- `PROVIDER_API_KEY=...`

Expected response: `{"candles":[{"time":1760000000000,"open":100.0,"high":100.2,"low":99.9,"close":100.1}]}`. Time is Unix milliseconds aligned to a 5-second boundary. Each record represents a **completed** 5-second candle. The backend polls each instrument every 5 seconds and never sends the key to Safari. Actual provider schemas, streaming capabilities, symbol identifiers, rate limits and licensing must be confirmed before wiring them up. Do not connect to unauthorized or undocumented endpoints.

## Read-only historical strategy research

When the server is explicitly running in `DATA_MODE=binance`, the endpoint `GET /api/backtest?symbol=BTCUSDT&expiry=3&payout=0.92` runs the existing MACD/Momentum/OsMA signal rules against the most recent in-memory completed five-second Binance Spot candles. It enters at the next candle open and settles after the selected number of candles; it reports sample size, win rate with a Wilson 95% interval, break-even win rate, expectancy, net P/L and maximum drawdown. Supported expiry is 1–6 candles; assumed payout must be greater than 0 and at most 1.

This endpoint deliberately refuses synthetic DEMO mode and the unverified generic provider mode. Binance Spot is free public reference data, not Pocket Option OTC data. A backtest result is descriptive research, not a prediction or permission to trade. The rolling in-memory sample is limited and does not model broker execution, changing payout, slippage, latency, or OTC price differences. It never places orders.

## Autonomous demo engine

The dashboard's demo panel can run simulated positions automatically when the server is in its default synthetic DEMO mode. It records UP/DOWN entries, settles them after the selected number of 5-second candles, and reports demo P/L and observed win rate. Defaults: $1 virtual stake, 15-second expiry, $10 daily loss cap, three consecutive losses, and at most three open positions. Stake is capped at $5 and risk limits are configurable within conservative bounds. Start/stop/configuration endpoints are /api/demo/start, /api/demo/stop, and /api/demo/config; status is /api/demo/status.

**These are not market trades.** Synthetic price movements are generated for software testing only. The reported win rate is not predictive and is not evidence of an edge. In provider mode, the engine deliberately refuses to open demo trades until a separate validated data adapter marks the data appropriately; provider prices are never silently treated as synthetic.

## Safety and data integrity

- 12-second stale-data threshold forces WAIT.
- No signal before 40 completed candles.
- Rejects invalid OHLC data and out-of-order timestamps.
- Indicators must agree to display UP or DOWN; otherwise WAIT.
- Feed errors force WAIT. A server-side provider error may be displayed as a stale feed.
- Read-only GET endpoints; no order execution.
- Never publish an API key in HTML or JavaScript.
- For a public deployment, add HTTPS, access control, request limits, monitoring, and appropriate provider compliance checks.
- Safari can suspend background tabs; continuous background alerts would require an additional permitted push notification service.
- Signals are not a validated predictive model. Binary-option payouts and latency can make apparently accurate signals unprofitable.

## Project layout

`server.js` backend + indicator engine + SSE stream; `public/index.html` interface; `public/app.js` browser client; `public/style.css` mobile design; `test.js` basic smoke tests.


## Autonomous engine build (feature branch)\n\nThe autonomous decision loop remains **synthetic demo only**. It now applies a separate quality gate before opening a virtual position: minimum history, valid and ordered OHLC, freshness, movement range, trend efficiency (to avoid choppy conditions), and agreement between the signal and recent price direction. Rejected setups are recorded as WAIT decisions. The gate is unit-tested separately. This is a research filter, not a proven profitable strategy; it has not been validated on out-of-sample broker data.\n\n## GPT Trading integration assessment (2 Nov 2026)\n\nGPT Trading Bot is an independent Telegram Mini App service. Its public website says its GPT Auto mode opens deals in Pocket Option through private API access, but its public pages do not publish a partner API, SDK, webhook, or supported third-party integration contract. It is therefore not currently safe or technically evidenced to wire directly into Fredo Trading AI. Do not share Pocket Option credentials or session tokens. A future integration requires written vendor documentation and confirmation from Pocket Option that the execution method is authorized. Until then, Fredo's execution state remains DISABLED.\n

## Binance live market mode (feature branch)

To use the public Binance Spot aggregate-trade WebSocket (no API key required for public market data), set `DATA_MODE=binance` in the Render service environment and redeploy. The server subscribes to the supported crypto symbols in `binance-feed.js`, aggregates incoming trades into UTC-aligned 5-second OHLCV candles, and streams updates to the browser over SSE.

Supported initial symbols: BTCUSDT, ETHUSDT, BNBUSDT, SOLUSDT, XRPUSDT, DOGEUSDT, ADAUSDT, LINKUSDT. These are **Binance Spot reference prices, not Pocket Option OTC quotes**. No stocks, forex, or broker OTC instruments are included in this feed. No API key, broker login, or order endpoint is used. A disconnected or stale stream must display WAIT.

The default mode remains synthetic demo until `DATA_MODE=binance` is explicitly set. Do not use synthetic demo results as live-market evidence. This feed integration is read-only and is not a trading recommendation.


## Fredo Quantum Strategy Lab

The Fredo Quantum research module classifies recent market conditions (trending, ranging, choppy, high volatility, mixed), compares four fixed candidate strategies on the first 60% of the collected candle sample, selects the strongest eligible candidate by training expectancy, and evaluates it on the untouched final 40%. It reports training results, out-of-sample trade count, expectancy, net units, drawdown and the assumed payout break-even win rate. It requires DATA_MODE=binance and at least 100 completed candles; it refuses synthetic demo and unverified provider feeds. This is a research screen only, not a validated predictive system, not a signal subscription, and not an execution engine. A small or positive sample is not evidence of future profitability. Run `npm test` to include its validation tests.
