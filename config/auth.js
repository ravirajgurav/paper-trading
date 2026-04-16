const DEFAULT_JWT_SECRET = 'papertrade-local-secret';

function getJwtSecret() {
  return process.env.JWT_SECRET || DEFAULT_JWT_SECRET;
}

module.exports = {
  getJwtSecret,
};
