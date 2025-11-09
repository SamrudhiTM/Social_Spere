const mongoose = require("mongoose");

const MessageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: String, // will reference Conversation._id
      required: true,
    },
    sender: {
      type: String, // userId
      required: true,
    },
    text: {
      type: String,
    },
    img: {
      type: String, // optional image attachment
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Message", MessageSchema);
