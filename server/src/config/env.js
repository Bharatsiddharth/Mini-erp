require('dotenv').config();
const { SELLER_STATE, STATE_CODE_BY_NAME } = require('./constants');

const required = ['MONGO_URI', 'JWT_SECRET'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length && process.env.NODE_ENV !== 'test') {
  console.error(`Missing required environment variables: ${missing.join(', ')}. Copy .env.example to .env first.`);
  process.exit(1);
}

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET || 'test-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  seller: {
    name: process.env.SELLER_NAME || 'Shree Traders',
    gstin: process.env.SELLER_GSTIN || '',
    address: process.env.SELLER_ADDRESS || '',
    phone: process.env.SELLER_PHONE || '',
    email: process.env.SELLER_EMAIL || '',
    state: SELLER_STATE,
    stateCode: STATE_CODE_BY_NAME[SELLER_STATE],
  },
};
