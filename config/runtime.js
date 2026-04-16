function stripTrailingSlash(value) {
  return String(value || '').replace(/\/+$/, '');
}

const PORT = Number(process.env.PORT || 5000);
const HOST = process.env.HOST || '0.0.0.0';
const LOCAL_BASE_URL = `http://localhost:${PORT}`;
const BASE_URL = stripTrailingSlash(
  process.env.BASE_URL || process.env.VITE_API_URL || LOCAL_BASE_URL
);
const VITE_API_URL = stripTrailingSlash(
  process.env.VITE_API_URL || BASE_URL || LOCAL_BASE_URL
);

module.exports = {
  PORT,
  HOST,
  BASE_URL,
  VITE_API_URL,
};
