const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../config/auth');

module.exports = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token. Access denied.' });

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.user = decoded;   // { user_id, email }
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid or expired token.' });
  }
};
