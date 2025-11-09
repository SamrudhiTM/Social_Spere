const router = require("express").Router();
const Message = require("../models/Message");
const Conversation = require("../models/Conversation");

// Send a message (auto-create conversation if none exists)
router.post("/", async (req, res) => {
  const { senderId, receiverId, text, img } = req.body;

  if (!senderId || !receiverId) {
    return res.status(400).json("senderId and receiverId are required");
  }

  try {
    // 1. Check if conversation already exists
    let conversation = await Conversation.findOne({
      members: { $all: [senderId, receiverId] },
    });

    // 2. Create conversation if it doesn't exist
    if (!conversation) {
      conversation = new Conversation({ members: [senderId, receiverId] });
      conversation = await conversation.save();
    }

    // 3. Create message
    const newMessage = new Message({
      conversationId: conversation._id,
      sender: senderId,
      text,
      img: img || null,
    });

    const savedMsg = await newMessage.save();
    res.status(200).json(savedMsg);
  } catch (err) {
    res.status(500).json(err);
  }
});

// Get messages for a conversation
router.get("/:conversationId", async (req, res) => {
  try {
    const messages = await Message.find({ conversationId: req.params.conversationId });
    res.status(200).json(messages);
  } catch (err) {
    res.status(500).json(err);
  }
});

// Get all conversations for a user
router.get("/conversations/:userId", async (req, res) => {
  try {
    const convs = await Conversation.find({
      members: { $in: [req.params.userId] },
    });
    res.status(200).json(convs);
  } catch (err) {
    res.status(500).json(err);
  }
});

module.exports = router;
