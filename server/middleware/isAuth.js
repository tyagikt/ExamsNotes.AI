import jwt from "jsonwebtoken";
import { getJwtSecret } from "../utils/config.js";

const extractToken = (req) => {
  if (req.cookies?.token) return req.cookies.token;
  if (req.headers.authorization?.startsWith("Bearer ")) {
    return req.headers.authorization.split(" ")[1];
  }
  return null;
};

const isAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);

    if (!token) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const verifyToken = jwt.verify(token, getJwtSecret());
    if (!verifyToken?.userId) {
      return res.status(401).json({ message: "Invalid authentication token" });
    }

    req.userId = verifyToken.userId;
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Session expired, please sign in again" });
    }
    return res.status(500).json({ message: `Auth verification error: ${error.message}` });
  }
};

/** Attach req.userId when a valid session cookie/token exists, otherwise continue as guest. */
export const optionalAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (token) {
      const verifyToken = jwt.verify(token, getJwtSecret());
      if (verifyToken?.userId) {
        req.userId = verifyToken.userId;
      }
    }
  } catch {
    req.userId = null;
  }
  next();
};

export default isAuth;
