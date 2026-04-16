const express = require('express');
const cors    = require('cors');
const path    = require('path');
require('dotenv').config();
const { PORT, HOST, BASE_URL, VITE_API_URL } = require('./config/runtime');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/env.js', (req, res) => {
  res.type('application/javascript');
  res.set('Cache-Control', 'no-store');
  res.send(
    `window.__APP_CONFIG__ = ${JSON.stringify({
      BASE_URL,
      VITE_API_URL,
    })};`
  );
});

app.use(express.static(path.join(__dirname, 'frontend')));

app.get('/api/health', (req, res) => {
  res.json({
    status: '✅ NSE PaperTrade API running!',
    port: PORT,
    baseUrl: BASE_URL,
  });
});

app.use('/api/auth',      require('./routes/auth'));
app.use('/api/stocks',    require('./routes/stocks'));
app.use('/api/orders',    require('./routes/orders'));
app.use('/api/portfolio', require('./routes/portfolio'));
app.use('/api/market',    require('./routes/market'));

app.listen(PORT, HOST, () => {
  console.log(`✅ Server running on ${BASE_URL}`);
});
