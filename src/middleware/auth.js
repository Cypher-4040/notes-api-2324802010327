
const jwt = require('jsonwebtoken');

module.exports = function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';

  const token = header.startsWith('Bearer ')
    ? header.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({
      error: 'Thiếu token'
    });
  }

  try {
    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    if (
      !payload ||
      typeof payload !== 'object' ||
      typeof payload.sub !== 'string'
    ) {
      return res.status(401).json({
        error: 'Token không hợp lệ'
      });
    }

    req.user = payload;
    next();
  } catch (error) {
    return res.status(401).json({
      error: 'Token không hợp lệ hoặc đã hết hạn'
    });
  }
};
