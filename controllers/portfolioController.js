const store = require('../data/store');

// GET /api/portfolio — holdings + analytics
exports.getPortfolio = async (req, res) => {
  const user_id = req.user.user_id;
  try {
    res.json(store.getPortfolio(user_id));
  } catch (err) {
    const status = err.code === 'USER_NOT_FOUND' ? 404 : 500;
    res.status(status).json({ error: err.message });
  }
};

// GET /api/portfolio/analytics — win/loss stats
exports.getAnalytics = async (req, res) => {
  const user_id = req.user.user_id;
  try {
    res.json(store.getAnalytics(user_id));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
