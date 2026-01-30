import express from "express";
import http from "http";
import mongoose from "mongoose";
import { Server } from "socket.io";
import multer from "multer";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import VideoModel from "./models/videoSchema.js";
import { v2 as cloudinary } from "cloudinary";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import dotenv from "dotenv";

dotenv.config()


cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

/*  ESM dirname fix */
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

const io = new Server(server, {
  cors: { origin: "*" }
});

app.use(cors({
  origin:"*"
}));
app.use(express.json());


/* 🔗 MongoDB */
await mongoose.connect(process.env.MONGODB_URI);
console.log("✅ MongoDB connected");

/* 📤 Multer storage */
const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: "solboard",
    resource_type: "auto", // IMPORTANT (images + videos)
    public_id: (req, file) =>
      `${Date.now()}-${file.originalname.split(".")[0]}`
  },
});


const upload = multer({ storage });

/* 📤 Upload video */
app.post("/api/upload", upload.single("video"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const video = await VideoModel.create({
      title: req.file.originalname,
      url: req.file.path,          // Cloudinary secure URL
      publicId: req.file.filename, // Cloudinary public_id
    });

    res.json(video);
  } catch (err) {
    console.error("❌ Upload error:", err);
    res.status(500).json({ error: "Upload failed" });
  }
});




/* 📃 Get videos */
app.get("/api/videos", async (_, res) => {
  const videos = await VideoModel.find().sort({ createdAt: -1 });
  res.json(videos);
});

/* 📺 CAST VIDEO */
app.post("/api/cast/:id", async (req, res) => {
  const video = await VideoModel.findById(req.params.id);
  if (!video) return res.status(404).json({ error: "Video not found" });

  io.emit("cast-video", {
    url: video.url,
    title: video.title
  });

  res.json({ success: true });
});


/* 🗑️ Delete video */
app.delete("/api/videos/:id", async (req, res) => {
  try {
    const video = await VideoModel.findById(req.params.id);
    if (!video) return res.status(404).json({ error: "Video not found" });

    // Delete from Cloudinary
    await cloudinary.uploader.destroy(video.publicId, {
      resource_type: "video", // VERY IMPORTANT
    });

    await video.deleteOne();
    io.emit("video-deleted", { id: video._id });

    res.json({ success: true });
  } catch (err) {
    console.error("❌ Delete error:", err);
    res.status(500).json({ error: "Delete failed" });
  }
});






/* 🎮 Playback controls */
io.on("connection", socket => {
  console.log("🟢 Connected:", socket.id);

  socket.on("control", data => {
    io.emit("control", data);
  });

  socket.on("disconnect", () => {
    console.log("🔴 Disconnected:", socket.id);
  });
});

server.listen(PORT, () => {
  console.log("🚀 Server running on port 3000");
});
