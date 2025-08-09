const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Post = require('../models/Post');

// ✅ Middleware to verify token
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

// ✅ Configure Multer for file upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'uploads/';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir); // create uploads folder if not exists
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});
const upload = multer({ storage });

// ✅ Create Post (with optional image)
router.post('/create', verifyToken, upload.single('image'), async (req, res) => {
  try {
    const post = new Post({
      user: req.userId,
      content: req.body.content,
      image: req.file ? `/uploads/${req.file.filename}` : null
    });

    await post.save();
    res.status(201).json({ message: "Post created", post });
  } catch (err) {
    console.error("❌ Error creating post:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ Get all posts
router.get('/', async (req, res) => {
  try {
    const posts = await Post.find()
      .sort({ createdAt: -1 })
      .populate('user', 'username email')
      .populate('likes', 'username')
      .populate('comments.user', 'username'); // ✅ important

    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// ✅ Get user’s own posts
router.get('/mine', verifyToken, async (req, res) => {
  try {
    const posts = await Post.find({ user: req.userId }).sort({ createdAt: -1 });
    res.json(posts);
  } catch (err) {
    res.status(500).json({ message: "Error fetching your posts" });
  }
});

// ✅ Like a post
router.post('/:id/like', verifyToken, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });

    const alreadyLiked = post.likes.includes(req.userId);
    if (alreadyLiked) {
      post.likes = post.likes.filter(id => id.toString() !== req.userId);
      await post.save();
      return res.json({ message: "Post unliked" });
    } else {
      post.likes.push(req.userId);
      await post.save();
      return res.json({ message: "Post liked" });
    }
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ Comment on post
router.post('/:id/comment', verifyToken, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });

    post.comments.push({ user: req.userId, text: req.body.text });
    await post.save();
    res.json({ message: "Comment added" });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

// ✅ Serve static image files
router.use('/uploads', express.static('uploads'));

module.exports = router;
