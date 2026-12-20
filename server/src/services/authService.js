const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { jwtSecret, jwtExpiresIn } = require('../config/env');

async function login(email, password) {
  const user = await User.findOne({ email }).select('+password');
  // Same message for unknown email and wrong password so accounts cannot be probed.
  if (!user || !user.isActive || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  const token = jwt.sign({ sub: user._id.toString(), role: user.role }, jwtSecret, { expiresIn: jwtExpiresIn });
  return { token, user: { id: user._id, name: user.name, email: user.email, role: user.role } };
}

module.exports = { login };
