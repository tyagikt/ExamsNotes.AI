import jwt from "jsonwebtoken";
import { getJwtSecret } from "../utils/config.js";

const isAuth = async (req, res, next) => {
  try {
    let token = req.cookies?.token;

    if (!token && req.headers.authorization?.startsWith("Bearer ")) {
      token = req.headers.authorization.split(" ")[1];
    }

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

export default isAuth;
