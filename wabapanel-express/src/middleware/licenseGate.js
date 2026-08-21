/**
 * License Gate Middleware — BYPASS VERSION
 * Always allows all requests through. No license check.
 */
module.exports = function licenseGate(req, res, next) {
  return next();
};