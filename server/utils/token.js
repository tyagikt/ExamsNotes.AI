import jwt from "jsonwebtoken";
import { getJwtSecret } from "./config.js";

export const getToken = async (userId) => {
  try {
    const token = jwt.sign({ userId }, getJwtSecret(), { expiresIn: "7d" });
    return token;
  } catch (error) {
    console.error("Token generation error:", error.message);
    throw error;
  }
};
