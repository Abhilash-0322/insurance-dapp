# Insurance dApp

## Local development

```bash
npx hardhat run scripts/deploy.js --network localhost
```

```bash
cd frontend
npm install
npm run dev
```

## Deploying contract to a public network

1. Export the deployment env vars (values shown are examples):

```bash
export DEPLOY_RPC_URL="https://sepolia.infura.io/v3/xxx"
export DEPLOY_PRIVATE_KEY="0x..."
export DEPLOY_CHAIN_ID="11155111"
```

2. Deploy the contract:

```bash
npx hardhat run scripts/deploy.js --network deploy
```

3. Keep the deployed contract address for the frontend configuration.

## Vercel deployment (frontend is Vite)

1. Create a new Vercel project and set **Root Directory** to `frontend`.
2. Set **Build Command** to `npm run build`.
3. Set **Output Directory** to `dist`.
4. Add the following environment variables in Vercel (Project Settings → Environment Variables):

- `VITE_CONTRACT_ADDRESS` (required)
- `VITE_CHAIN_ID` (required)
- `VITE_CHAIN_NAME` (recommended)
- `VITE_RPC_URL` (required if the chain is not already in the user’s wallet)
- `VITE_BLOCK_EXPLORER_URL` (optional)
- `VITE_NATIVE_CURRENCY_NAME` (optional, defaults to ETH)
- `VITE_NATIVE_CURRENCY_SYMBOL` (optional, defaults to ETH)
- `VITE_NATIVE_CURRENCY_DECIMALS` (optional, defaults to 18)

5. Redeploy after saving env vars.
