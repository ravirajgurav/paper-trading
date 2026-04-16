const store = require('../data/store');

// GET /api/stocks — all stocks
exports.getAllStocks = async (req, res) => {
  try {
    res.json(store.listStocks());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/stocks/:symbol — single stock
exports.getStock = async (req, res) => {
  try {
    const stock = store.getStock(req.params.symbol);
    if (!stock)
      return res.status(404).json({ error: 'Stock not found.' });
    res.json(stock);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
