import mongoose from 'mongoose';

const videoSchema = new mongoose.Schema(
  {
    title: String,
    url: { type: String, required: true },
    publicId: { type: String, required: true },
  },
  { timestamps: true }
);


// const mongoose modal
const VideoModel = mongoose.model("videoCast" , videoSchema);

export default VideoModel;