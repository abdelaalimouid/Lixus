# Lixus Backend

Node.js / Express API server powering the Lixus skincare intelligence platform.

## Quick start

```bash
cp .env.example .env   # fill in your API keys
npm install
npm start              # listens on http://0.0.0.0:3000
```

## Test scripts

```bash
npm run handshake   # verify Perfect Corp S2S connectivity
npm run verdict     # run full pipeline smoke test
```

See the root README for full architecture documentation.
