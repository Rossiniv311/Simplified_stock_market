import express from "express";

type Stock = {
  name: string;
  quantity: number;
};

type Wallet = {
    id: string;
    stocks: Record<string, number>;
};

const wallets: Record<string, Wallet> = {};

type LogEntry = {
    type: "buy" | "sell";
    wallet_id: string;
    stock_name: string;
};

const auditLog: LogEntry[] = [];

let bankStocks: Record<string, number> = {};

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());

app.get("/health", (req, res) => {
  res.status(200).send("OK");
});

app.get("/wallets/:walletId", (req, res) => {
    const walletId = req.params.walletId;
    const wallet = wallets[walletId];

    const stocks: Stock[] = wallet
        ? Object.entries(wallet.stocks).map(([name, quantity]) => ({ name, quantity }))
        : [];

    res.status(200).json({ id: walletId, stocks });
});

app.get("/wallets/:walletId/stocks/:stockName", (req, res) => {
    const walletId = req.params.walletId;
    const stockName = req.params.stockName;
    const wallet = wallets[walletId];

    if (!wallet) {
        return res.status(200).send("0");
    }

    const quantity = wallet.stocks[stockName] ?? 0;
    res.status(200).send(quantity.toString());
});

app.get("/stocks", (req, res) => {
    const stocks: Stock[] = Object.entries(bankStocks).map(([name, quantity]) => ({ name, quantity }));
    res.status(200).json({stocks});
});

app.get("/log", (req, res) => {
    res.status(200).json({log: auditLog});
});

app.post("/stocks", (req, res) => {
    const { stocks } = req.body as { stocks: Stock[] };

    if (!Array.isArray(stocks)) {
        return res.status(400).json({ error: "Invalid request body" });
    }

    const newBankStocks: Record<string, number> = {};

    for (const stock of stocks) {
        if (
            typeof stock.name !== "string" ||
            typeof stock.quantity !== "number" ||
            stock.quantity < 0
        ) {
            return res.status(400).json({ error: "Invalid stock data" });
        }
        newBankStocks[stock.name] = stock.quantity;
    }

    bankStocks = newBankStocks;
    res.status(200).send();
});

app.post("/wallets/:walletId/stocks/:stockName", (req, res) => {
    const walletId = req.params.walletId;
    const stockName = req.params.stockName;
    const {type} = req.body as { type: "buy" | "sell" };

    if (type !== "buy" && type !== "sell") {
        return res.status(400).json({ error: "Invalid operation type" });
    }

    if (!(stockName in bankStocks)) {
        return res.status(404).json({ error: "Stock not found in bank" });
    }

    if (type === "buy") {
        if (bankStocks[stockName] <= 0) {
            return res.status(400).json({ error: "Not enough stocks in bank to buy" });
        }
        if (!wallets[walletId]) {
            wallets[walletId] = { id: walletId, stocks: {} };
        }

        bankStocks[stockName] -= 1;
        wallets[walletId].stocks[stockName] = (wallets[walletId].stocks[stockName] || 0) + 1;

        auditLog.push({ type: "buy", wallet_id: walletId, stock_name: stockName });
        return res.status(200).send();
    }

    if (type === "sell") {
        const wallet = wallets[walletId];

        if (!wallet || (wallet.stocks[stockName] ?? 0) <= 0) {
            return res.status(400).json({ error: "Not enough stocks in wallet to sell" });
        }

        wallet.stocks[stockName] -= 1;
        bankStocks[stockName] += 1;

        auditLog.push({ type: "sell", wallet_id: walletId, stock_name: stockName });
        return res.status(200).send();
    }
});

app.post("/chaos", (req, res) => {
    res.status(200).send("Chaos");
    process.exit(1);
});

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});