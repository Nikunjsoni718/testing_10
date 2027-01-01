const express = require('express');
const { registerUser, getUserProfile } = require('../controllers/userController');
const { requireAuth } = require('../middleware/authMiddleware');
const { revokeSession } = require('../services/authService');

const router = express.Router();

router.post('/register', registerUser);
router.get('/profile', requireAuth, getUserProfile);
router.post('/logout', requireAuth, async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const rawToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : authHeader.trim();

    await revokeSession(rawToken);
    return res.status(200).json({ message: 'Logged out successfully' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
