import mongoose from "mongoose";
import { isMongoConfigured } from "./config.js";

let mongoConnected = false;
let connectPromise = null;

export const isMongoConnected = () =>
  mongoConnected && mongoose.connection.readyState === 1;

const connectDb = async () => {
  if (isMongoConnected()) {
    return true;
  }

  if (!isMongoConfigured()) {
    if (!connectPromise) {
      console.log("ℹ️ MONGODB_URL not configured — using local JSON store");
      connectPromise = Promise.resolve(false);
    }
    mongoConnected = false;
    return false;
  }

  if (!connectPromise) {
    connectPromise = mongoose
      .connect(process.env.MONGODB_URL, {
        serverSelectionTimeoutMS: 5000,
      })
      .then(() => {
        mongoConnected = true;
        console.log("✅ MongoDB Connected");
        return true;
      })
      .catch((error) => {
        mongoConnected = false;
        connectPromise = null;
        console.warn("⚠️ MongoDB connection failed:", error.message);
        return false;
      });
  }

  return connectPromise;
};

export default connectDb;
