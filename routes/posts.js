const router = require("express").Router();
const Post = require("../models/Post");
const User = require("../models/User");
const multer = require("multer");
const fs = require("fs");
const path = require("path");

// ---------- Multer setup ----------
const uploadDir = path.join(__dirname, "..", "uploads");

// Ensure uploads folder exists
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  },
});

const upload = multer({ storage });

// ---------- Routes ----------

// Create a post (with optional image)
router.post("/create", upload.single("image"), async (req, res) => {
  try {
    const newPost = new Post({
      userId: req.body.userId,
      desc: req.body.desc,
      img: req.file ? "uploads/" + req.file.filename : null, // save relative path
    });

    const savedPost = await newPost.save();
    res.status(200).json(savedPost);
  } catch (err) {
    res.status(500).json(err);
  }
});

// Update post (text only)
router.put("/:id", async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (post.userId !== req.body.userId) {
      return res.status(403).json("You can update only your post");
    }

    await post.updateOne({ $set: { desc: req.body.desc || post.desc } });
    res.status(200).json("The post has been updated");
  } catch (err) {
    res.status(500).json(err);
  }
});

// Delete post (also deletes image if exists)
router.delete("/:id", async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (post.userId !== req.body.userId) {
      return res.status(403).json("You can delete only your post");
    }

    // Delete image safely
    if (post.img) {
      const filePath = path.join(__dirname, "..", post.img);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await post.deleteOne();
    res.status(200).json("The post has been deleted");
  } catch (err) {
    res.status(500).json(err);
  }
});

// Like / Dislike post
router.put("/:id/like", async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post.likes.includes(req.body.userId)) {
      await post.updateOne({ $push: { likes: req.body.userId } });
      res.status(200).json("The post has been liked");
    } else {
      await post.updateOne({ $pull: { likes: req.body.userId } });
      res.status(200).json("The post has been disliked");
    }
  } catch (err) {
    res.status(500).json(err);
  }
});

// Get a single post
router.get("/:id", async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    res.status(200).json(post);
  } catch (err) {
    res.status(500).json(err);
  }
});

// Get timeline posts
router.get("/timeline/all", async (req, res) => {
  try {
    const userId = req.query.userId; // use query param instead of body
    const currentUser = await User.findById(userId);
    const userPosts = await Post.find({ userId: currentUser._id });
    const friendPosts = await Promise.all(
      currentUser.followings.map((friendId) => Post.find({ userId: friendId }))
    );
    res.status(200).json(userPosts.concat(...friendPosts));
  } catch (err) {
    res.status(500).json(err);
  }
});

// Add a comment to a post
router.post("/:id/comment", async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    const newComment = {
      userId: req.body.userId,
      text: req.body.text,
    };

    post.comments.push(newComment);
    await post.save();

    res.status(200).json(post.comments);
  } catch (err) {
    res.status(500).json(err);
  }
});

// Get all comments of a post
router.get("/:id/comments", async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    res.status(200).json(post.comments);
  } catch (err) {
    res.status(500).json(err);
  }
});

// Delete a comment (only by comment owner)
router.delete("/:id/comment/:commentId", async (req, res) => {
  try {
    const postId = req.params.id?.trim();         // safely get post ID
    const commentId = req.params.commentId?.trim(); // safely get comment ID
    const userId = req.body.userId?.trim();       // safely get userId from body

    if (!postId || !commentId || !userId) {
      return res.status(400).json({ error: "Post ID, Comment ID, and userId are required" });
    }

    // 1️⃣ Find post
    const post = await Post.findById(postId);
    if (!post) return res.status(404).json({ error: "Post not found" });

    // 2️⃣ Find comment
    const comment = post.comments.id(commentId);
    if (!comment) return res.status(404).json({ error: "Comment not found" });

    // 3️⃣ Check ownership
    if (comment.userId.toString() !== userId) {
      return res.status(403).json({ error: "You can delete only your comment" });
    }

    // 4️⃣ Remove comment
    comment.remove();
    await post.save();

    res.status(200).json({ message: "Comment deleted", comments: post.comments });
  } catch (err) {
    console.error("Delete comment error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});



module.exports = router;
