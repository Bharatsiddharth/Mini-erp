// Route-level checks that do not need a database: auth guards and request validation.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/unused';
process.env.CLIENT_URL = 'https://configured.example';
const request = require('supertest');
const app = require('../src/app');

describe('CORS', () => {
  test.each([
    'https://configured.example',
    'https://mini-erp-1-uqpi.onrender.com',
    'http://localhost:5173',
  ])('allows %s on preflight requests', async (origin) => {
    const res = await request(app)
      .options('/api/auth/login')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type');

    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(origin);
  });
});

describe('auth guards', () => {
  test.each([
    ['get', '/api/customers'],
    ['get', '/api/products'],
    ['post', '/api/orders'],
    ['post', '/api/orders/507f1f77bcf86cd799439011/confirm'],
    ['delete', '/api/customers/507f1f77bcf86cd799439011'],
    ['get', '/api/dashboard'],
  ])('%s %s without a token returns 401', async (method, url) => {
    const res = await request(app)[method](url);
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('garbage token returns 401', async () => {
    const res = await request(app).get('/api/customers').set('Authorization', 'Bearer nope');
    expect(res.status).toBe(401);
  });
});

describe('validation and errors', () => {
  test('login with a bad body returns 400 with field errors', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field)).toEqual(expect.arrayContaining(['email', 'password']));
  });

  test('unknown route returns a JSON 404', async () => {
    const res = await request(app).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
