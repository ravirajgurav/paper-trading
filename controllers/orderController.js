const store = require('../data/store');

function getErrorStatus(code) {
  if (code === 'USER_NOT_FOUND' || code === 'STOCK_NOT_FOUND') return 404;
  if (code === 'INSUFFICIENT_CASH' || code === 'INSUFFICIENT_HOLDINGS')
    return 400;
  return 500;
}

function parseTradeInput(body) {
  const symbol = String(body?.symbol || '').trim().toUpperCase();
  const quantity = Number(body?.quantity);
  const price = Number(body?.price);
  const order_type = String(body?.order_type || 'MARKET').trim().toUpperCase();

  if (!symbol || !Number.isInteger(quantity) || quantity <= 0 || !Number.isFinite(price) || price <= 0) {
    return null;
  }

  return {
    symbol,
    quantity,
    price: Number(price.toFixed(2)),
    order_type,
  };
}

// POST /api/orders/buy
exports.buyStock = async (req, res) => {
  const user_id = req.user.user_id;
  const trade = parseTradeInput(req.body);

  if (!trade)
    return res.status(400).json({ error: 'Symbol, quantity and price required.' });
  try {
    const result = store.buyStock({
      userId: user_id,
      symbol: trade.symbol,
      quantity: trade.quantity,
      price: trade.price,
      orderType: trade.order_type,
    });
    res.json({
      message: `Bought ${trade.quantity} shares of ${trade.symbol} at ₹${trade.price}`,
      order_id: result.order_id,
      total_amount: result.total_amount,
    });
  } catch (err) {
    res.status(getErrorStatus(err.code)).json({ error: err.message });
  }
};

// POST /api/orders/sell
exports.sellStock = async (req, res) => {
  const user_id = req.user.user_id;
  const trade = parseTradeInput(req.body);

  if (!trade)
    return res.status(400).json({ error: 'Symbol, quantity and price required.' });
  try {
    const result = store.sellStock({
      userId: user_id,
      symbol: trade.symbol,
      quantity: trade.quantity,
      price: trade.price,
      orderType: trade.order_type,
    });
    res.json({
      message: `Sold ${trade.quantity} shares of ${trade.symbol} at ₹${trade.price}`,
      order_id: result.order_id,
      realized_pnl: result.realized_pnl,
      pnl_pct: result.pnl_pct,
      is_profit: result.is_profit,
    });
  } catch (err) {
    res.status(getErrorStatus(err.code)).json({ error: err.message });
  }
};

// GET /api/orders/history
exports.getHistory = async (req, res) => {
  const user_id = req.user.user_id;
  try {
    res.json(store.getOrderHistory(user_id));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
