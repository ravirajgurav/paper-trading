const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const store = require('../data/store');
const { getJwtSecret } = require('../config/auth');

exports.register = async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ error: 'All fields required.' });
  try {
    const existing = store.findUserByEmail(email);
    if (existing)
      return res.status(400).json({ error: 'Email already registered.' });
    const hashed = await bcrypt.hash(password, 10);
    store.createUser({ name, email, password: hashed });
    res.status(201).json({ message: 'Account created!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = store.findUserByEmail(email);
    if (!user)
      return res.status(400).json({ error: 'Invalid email or password.' });
    const match = await bcrypt.compare(password, user.password);
    if (!match)
      return res.status(400).json({ error: 'Invalid email or password.' });
    const token = jwt.sign(
      { user_id: user.user_id, email: user.email },
      getJwtSecret(),
      { expiresIn: '7d' }
    );
    res.json({ token, user: store.toPublicUser(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
