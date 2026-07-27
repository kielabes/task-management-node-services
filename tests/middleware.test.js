const jwt = require('jsonwebtoken');
const { authenticate, requireRole } = require('../src/middleware/auth');
const { verifyInternalKey } = require('../src/middleware/verifyInternalKey');

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('authenticate middleware', () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    process.env = { ...OLD_ENV, JWT_SECRET: 'test-secret' };
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it('rejects requests with no token', () => {
    const req = { headers: {} };
    const res = mockRes();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('attaches the decoded user on a valid token', () => {
    const token = jwt.sign({ sub: 1, role: 'admin', name: 'A', email: 'a@test.com' }, 'test-secret');
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = mockRes();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.user).toMatchObject({ id: 1, role: 'admin' });
  });

  it('rejects an invalid token', () => {
    const req = { headers: { authorization: 'Bearer not-a-real-token' } };
    const res = mockRes();
    const next = jest.fn();

    authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('requireRole middleware', () => {
  it('allows a matching role through', () => {
    const req = { user: { role: 'manager' } };
    const res = mockRes();
    const next = jest.fn();

    requireRole('admin', 'manager')(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  it('blocks a non-matching role', () => {
    const req = { user: { role: 'team_member' } };
    const res = mockRes();
    const next = jest.fn();

    requireRole('admin', 'manager')(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('verifyInternalKey middleware', () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    process.env = { ...OLD_ENV, LARAVEL_INTERNAL_KEY: 'shared-secret' };
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it('rejects requests without the correct key', () => {
    const req = { headers: {} };
    const res = mockRes();
    const next = jest.fn();

    verifyInternalKey(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  it('allows requests with the correct key', () => {
    const req = { headers: { 'x-internal-key': 'shared-secret' } };
    const res = mockRes();
    const next = jest.fn();

    verifyInternalKey(req, res, next);

    expect(next).toHaveBeenCalled();
  });
});
