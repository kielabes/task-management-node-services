/**
 * Protects endpoints meant to be called only by the Laravel API
 * (server-to-server), such as POST /api/notifications/send.
 */
function verifyInternalKey(req, res, next) {
  const expected = process.env.LARAVEL_INTERNAL_KEY;
  const provided = req.headers['x-internal-key'];

  if (!expected || provided !== expected) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  return next();
}

module.exports = { verifyInternalKey };
