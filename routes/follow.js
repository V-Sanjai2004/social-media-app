const express = require('express');
const router = express.Router();
const User = require('../models/User');
const jwt = require('jsonwebtoken');

// Verify token middleware
function verifyToken(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ message: "No token provided" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.id;
    next();
  } catch (err) {
    return res.status(403).json({ message: "Invalid token" });
  }
}

// ✅ Follow a user
router.post('/:id/follow', verifyToken, async (req, res) => {
  try {
    const targetUser = await User.findById(req.params.id);
    const currentUser = await User.findById(req.userId);

    if (!targetUser || !currentUser) return res.status(404).json({ message: 'User not found' });
    if (targetUser._id.equals(currentUser._id)) return res.status(400).json({ message: 'You cannot follow yourself' });

    if (!targetUser.followers.includes(currentUser._id)) {
      targetUser.followers.push(currentUser._id);
      currentUser.following.push(targetUser._id);
      await targetUser.save();
      await currentUser.save();
      return res.json({ message: 'Followed successfully' });
    } else {
      return res.status(400).json({ message: 'Already following this user' });
    }
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ Unfollow a user
router.post('/:id/unfollow', verifyToken, async (req, res) => {
  try {
    const targetUser = await User.findById(req.params.id);
    const currentUser = await User.findById(req.userId);

    if (!targetUser || !currentUser) return res.status(404).json({ message: 'User not found' });

    targetUser.followers = targetUser.followers.filter(id => !id.equals(currentUser._id));
    currentUser.following = currentUser.following.filter(id => !id.equals(targetUser._id));

    await targetUser.save();
    await currentUser.save();

    res.json({ message: 'Unfollowed successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
