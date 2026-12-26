const logger = require('../utils/logger');

function errorHandler(err, req, res, next) {
  const statusCode =
    Number.isInteger(err.statusCode) && err.statusCode >= 400 && err.statusCode < 600
      ? err.statusCode
      : 500;

  logger.error('Unhandled request error', {
    method: req.method,
    path: req.originalUrl,
    statusCode,
    message: err.message,
  });

  if (res.headersSent) {
    return next(err);
  }

  const clientMessage =
    statusCode >= 500 ? 'Internal server error' : err.message;

  return res.status(statusCode).json({ error: clientMessage });
}

module.exports = errorHandler;
