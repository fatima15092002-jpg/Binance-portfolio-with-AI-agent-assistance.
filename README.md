# Binance Dashboard

A React, TypeScript, and Vite-powered web application for displaying your Binance account dashboard.

## Overview
This application retrieves and displays your Binance account balances across Spot, Funding, Futures (USDT and Coin-M), and Margin, as well as 24-hour price changes. It connects securely to the Binance API by signing requests locally using your API keys.

## Features
- Fetches and displays Binance account data.
- Live 24h ticker prices and price movements.
- Built with React 19 and styled with Tailwind CSS 4.
- Fast local development with Vite.

## Prerequisites
- Node.js (v18+)
- npm / yarn / pnpm

## Getting Started

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Configure Environment Variables**:
   A template file `env.text` is provided. Create a `.env` file in the root of the project and update it with your actual API credentials:
   ```env
   VITE_BINANCE_API_KEY=your_binance_api_key_here
   VITE_BINANCE_API_SECRET=your_binance_api_secret_here
   ```

3. **Run the Development Server**:
   ```bash
   npm run dev
   ```
   Open your browser and navigate to `http://localhost:5173`.

## Technologies Used
- [React](https://react.dev/)
- [Vite](https://vitejs.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [CryptoJS](https://github.com/brix/crypto-js)
- Radix UI & Lucide React Icons
