const fs = require('fs');
const path = require('path');

const stocks = require('./stocks');

const STORE_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : __dirname;
const STORE_FILE = path.join(STORE_DIR, 'store.json');
const DEFAULT_VIRTUAL_CASH = 1_000_000;

function createStoreError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function roundMoney(value) {
  return Number(Number(value).toFixed(2));
}

function normalizeSymbol(symbol) {
  return String(symbol || '').trim().toUpperCase();
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function createEmptyStore() {
  return {
    meta: {
      nextUserId: 1,
      nextOrderId: 1,
    },
    users: [],
    portfolio: [],
    orders: [],
    tradePnl: [],
  };
}

function ensureStoreFile() {
  if (!fs.existsSync(STORE_FILE)) {
    fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true });
    fs.writeFileSync(STORE_FILE, JSON.stringify(createEmptyStore(), null, 2));
  }
}

function readStore() {
  ensureStoreFile();
  const raw = fs.readFileSync(STORE_FILE, 'utf8');
  const parsed = JSON.parse(raw);

  return {
    meta: {
      nextUserId: Math.max(1, Number(parsed?.meta?.nextUserId) || 1),
      nextOrderId: Math.max(1, Number(parsed?.meta?.nextOrderId) || 1),
    },
    users: Array.isArray(parsed?.users) ? parsed.users : [],
    portfolio: Array.isArray(parsed?.portfolio) ? parsed.portfolio : [],
    orders: Array.isArray(parsed?.orders) ? parsed.orders : [],
    tradePnl: Array.isArray(parsed?.tradePnl) ? parsed.tradePnl : [],
  };
}

function writeStore(store) {
  fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2));
}

function sortStocks(list) {
  return list
    .slice()
    .sort(
      (left, right) =>
        left.sector.localeCompare(right.sector) ||
        left.symbol.localeCompare(right.symbol)
    );
}

function getStockBySymbol(symbol) {
  const normalized = normalizeSymbol(symbol);
  return stocks.find((stock) => stock.symbol === normalized) || null;
}

function getUserByIdFromStore(store, userId) {
  return (
    store.users.find((user) => user.user_id === Number(userId)) || null
  );
}

function toPublicUser(user) {
  return {
    user_id: user.user_id,
    name: user.name,
    email: user.email,
    virtual_cash: roundMoney(user.virtual_cash),
  };
}

function listStocks() {
  return sortStocks(stocks);
}

function getStock(symbol) {
  return getStockBySymbol(symbol);
}

function findUserByEmail(email) {
  const normalizedEmail = normalizeEmail(email);
  const store = readStore();
  return (
    store.users.find((user) => normalizeEmail(user.email) === normalizedEmail) ||
    null
  );
}

function createUser({ name, email, password }) {
  const normalizedEmail = normalizeEmail(email);
  const store = readStore();

  if (
    store.users.some(
      (user) => normalizeEmail(user.email) === normalizedEmail
    )
  ) {
    throw createStoreError('EMAIL_EXISTS', 'Email already registered.');
  }

  const user = {
    user_id: store.meta.nextUserId++,
    name: String(name || '').trim(),
    email: normalizedEmail,
    password,
    virtual_cash: DEFAULT_VIRTUAL_CASH,
    created_at: new Date().toISOString(),
  };

  store.users.push(user);
  writeStore(store);
  return user;
}

function getPortfolio(userId) {
  const store = readStore();
  const user = getUserByIdFromStore(store, userId);

  if (!user) {
    throw createStoreError('USER_NOT_FOUND', 'User not found.');
  }

  const holdings = store.portfolio
    .filter(
      (holding) =>
        holding.user_id === Number(userId) && Number(holding.quantity) > 0
    )
    .map((holding) => {
      const stock = getStockBySymbol(holding.symbol);
      return {
        ...holding,
        quantity: Number(holding.quantity),
        avg_buy_price: roundMoney(holding.avg_buy_price),
        company_name: stock?.company_name || holding.symbol,
        sector: stock?.sector || 'Other',
      };
    })
    .sort((left, right) => left.symbol.localeCompare(right.symbol));

  return {
    user: {
      name: user.name,
      email: user.email,
      virtual_cash: roundMoney(user.virtual_cash),
    },
    holdings,
  };
}

function getAnalytics(userId) {
  const store = readStore();
  const trades = store.tradePnl.filter(
    (trade) => trade.user_id === Number(userId)
  );

  const totalTrades = trades.length;
  const wins = trades.filter((trade) => Number(trade.is_profit) === 1).length;
  const losses = totalTrades - wins;
  const totalProfit = roundMoney(
    trades.reduce((sum, trade) => {
      return Number(trade.is_profit) === 1
        ? sum + Number(trade.realized_pnl || 0)
        : sum;
    }, 0)
  );
  const totalLossRaw = trades.reduce((sum, trade) => {
    return Number(trade.is_profit) === 0
      ? sum + Number(trade.realized_pnl || 0)
      : sum;
  }, 0);
  const pnlValues = trades.map((trade) => Number(trade.realized_pnl || 0));

  return {
    total_trades: totalTrades,
    wins,
    losses,
    win_rate: totalTrades
      ? roundMoney((wins * 100) / totalTrades)
      : 0,
    total_profit: totalProfit,
    total_loss: roundMoney(Math.abs(totalLossRaw)),
    net_pnl: roundMoney(
      trades.reduce((sum, trade) => sum + Number(trade.realized_pnl || 0), 0)
    ),
    best_trade: roundMoney(pnlValues.length ? Math.max(...pnlValues) : 0),
    worst_trade: roundMoney(pnlValues.length ? Math.min(...pnlValues) : 0),
  };
}

function buyStock({ userId, symbol, quantity, price, orderType }) {
  const normalizedSymbol = normalizeSymbol(symbol);
  const store = readStore();
  const user = getUserByIdFromStore(store, userId);
  const stock = getStockBySymbol(normalizedSymbol);

  if (!user) {
    throw createStoreError('USER_NOT_FOUND', 'User not found.');
  }

  if (!stock) {
    throw createStoreError('STOCK_NOT_FOUND', 'Stock not found.');
  }

  const totalAmount = roundMoney(quantity * price);
  if (Number(user.virtual_cash) < totalAmount) {
    throw createStoreError(
      'INSUFFICIENT_CASH',
      'Insufficient virtual cash.'
    );
  }

  user.virtual_cash = roundMoney(Number(user.virtual_cash) - totalAmount);

  const holding = store.portfolio.find(
    (entry) =>
      entry.user_id === Number(userId) && entry.symbol === normalizedSymbol
  );

  if (holding) {
    const newQuantity = Number(holding.quantity) + quantity;
    holding.avg_buy_price = roundMoney(
      (Number(holding.quantity) * Number(holding.avg_buy_price) +
        quantity * price) /
        newQuantity
    );
    holding.quantity = newQuantity;
  } else {
    store.portfolio.push({
      user_id: Number(userId),
      symbol: normalizedSymbol,
      quantity,
      avg_buy_price: roundMoney(price),
    });
  }

  const order = {
    order_id: store.meta.nextOrderId++,
    user_id: Number(userId),
    symbol: normalizedSymbol,
    order_type: String(orderType || 'MARKET').toUpperCase(),
    side: 'BUY',
    quantity,
    price: roundMoney(price),
    total_amount: totalAmount,
    created_at: new Date().toISOString(),
  };

  store.orders.push(order);
  writeStore(store);

  return {
    order_id: order.order_id,
    total_amount: totalAmount,
  };
}

function sellStock({ userId, symbol, quantity, price, orderType }) {
  const normalizedSymbol = normalizeSymbol(symbol);
  const store = readStore();
  const user = getUserByIdFromStore(store, userId);
  const stock = getStockBySymbol(normalizedSymbol);

  if (!user) {
    throw createStoreError('USER_NOT_FOUND', 'User not found.');
  }

  if (!stock) {
    throw createStoreError('STOCK_NOT_FOUND', 'Stock not found.');
  }

  const holding = store.portfolio.find(
    (entry) =>
      entry.user_id === Number(userId) && entry.symbol === normalizedSymbol
  );

  if (!holding || Number(holding.quantity) < quantity) {
    throw createStoreError(
      'INSUFFICIENT_HOLDINGS',
      'Not enough shares to sell.'
    );
  }

  const avgBuyPrice = roundMoney(holding.avg_buy_price);
  const totalAmount = roundMoney(quantity * price);
  const realizedPnl = roundMoney((price - avgBuyPrice) * quantity);
  const pnlPctBase = avgBuyPrice * quantity;
  const pnlPct = pnlPctBase
    ? roundMoney((realizedPnl / pnlPctBase) * 100)
    : 0;
  const isProfit = realizedPnl >= 0 ? 1 : 0;

  user.virtual_cash = roundMoney(Number(user.virtual_cash) + totalAmount);

  const newQuantity = Number(holding.quantity) - quantity;
  if (newQuantity === 0) {
    store.portfolio = store.portfolio.filter(
      (entry) =>
        !(
          entry.user_id === Number(userId) &&
          entry.symbol === normalizedSymbol
        )
    );
  } else {
    holding.quantity = newQuantity;
  }

  const order = {
    order_id: store.meta.nextOrderId++,
    user_id: Number(userId),
    symbol: normalizedSymbol,
    order_type: String(orderType || 'MARKET').toUpperCase(),
    side: 'SELL',
    quantity,
    price: roundMoney(price),
    total_amount: totalAmount,
    created_at: new Date().toISOString(),
  };

  store.orders.push(order);
  store.tradePnl.push({
    order_id: order.order_id,
    user_id: Number(userId),
    symbol: normalizedSymbol,
    quantity,
    avg_buy_price: avgBuyPrice,
    sell_price: roundMoney(price),
    realized_pnl: realizedPnl,
    pnl_pct: pnlPct,
    is_profit: isProfit,
    created_at: order.created_at,
  });

  writeStore(store);

  return {
    order_id: order.order_id,
    realized_pnl: realizedPnl,
    pnl_pct: pnlPct,
    is_profit: Boolean(isProfit),
  };
}

function getOrderHistory(userId) {
  const store = readStore();
  const pnlByOrderId = new Map(
    store.tradePnl.map((trade) => [trade.order_id, trade])
  );

  return store.orders
    .filter((order) => order.user_id === Number(userId))
    .map((order) => {
      const trade = pnlByOrderId.get(order.order_id);
      return {
        ...order,
        realized_pnl: trade ? trade.realized_pnl : null,
        pnl_pct: trade ? trade.pnl_pct : null,
        is_profit: trade ? trade.is_profit : null,
        avg_buy_price: trade ? trade.avg_buy_price : null,
      };
    })
    .sort((left, right) => {
      const timeDiff =
        new Date(right.created_at).getTime() -
        new Date(left.created_at).getTime();
      return timeDiff || right.order_id - left.order_id;
    });
}

module.exports = {
  DEFAULT_VIRTUAL_CASH,
  toPublicUser,
  listStocks,
  getStock,
  findUserByEmail,
  createUser,
  getPortfolio,
  getAnalytics,
  buyStock,
  sellStock,
  getOrderHistory,
};
