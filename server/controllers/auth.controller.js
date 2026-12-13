import crypto from "crypto";
import { createUser, findUserByEmail, sanitizeUser } from "../services/dataStore.js";
import { getToken } from "../utils/token.js";

const getCookieOptions = () => {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
};

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
};

const verifyPassword = (password, stored) => {
  if (!stored || !stored.includes(":")) return false;
  const [salt, expectedHex] = stored.split(":");
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
};

export const googleAuth = async (req, res) => {
  try {
    const { name, email } = req.body;
    if (!email || typeof email !== "string") {
      return res.status(400).json({ message: "Email is required" });
    }

    const displayName =
      typeof name === "string" && name.trim() ? name.trim() : email.split("@")[0];

    let user = await findUserByEmail(email);
    if (!user) {
      user = await createUser({
        name: displayName,
        email,
        authProvider: "google",
      });
    }

    const token = await getToken(user._id);
    res.cookie("token", token, getCookieOptions());
    return res.status(200).json(user);
  } catch (error) {
    return res.status(500).json({ message: `Google auth error: ${error.message}` });
  }
};

export const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Name is required" });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ message: "Valid email is required" });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }

    const user = await createUser({
      name: name.trim(),
      email: email.trim(),
      passwordHash: hashPassword(password),
      authProvider: "local",
    });

    const token = await getToken(user._id);
    res.cookie("token", token, getCookieOptions());
    return res.status(201).json(user);
  } catch (error) {
    return res.status(500).json({ message: `Registration error: ${error.message}` });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await findUserByEmail(email, { includeSecret: true });
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    if (!user.passwordHash) {
      return res.status(401).json({
        message: "This account uses Google Sign-In. Please continue with Google.",
      });
    }

    if (!verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const safeUser = sanitizeUser(user);
    const token = await getToken(safeUser._id);
    res.cookie("token", token, getCookieOptions());
    return res.status(200).json(safeUser);
  } catch (error) {
    return res.status(500).json({ message: `Login error: ${error.message}` });
  }
};

export const demoLogin = async (req, res) => {
  try {
    const demoEmail = "demo@examnotes.ai";
    let user = await findUserByEmail(demoEmail);
    if (!user) {
      user = await createUser({
        name: "Demo Student",
        email: demoEmail,
        authProvider: "demo",
      });
    }

    const token = await getToken(user._id);
    res.cookie("token", token, getCookieOptions());
    return res.status(200).json(user);
  } catch (error) {
    return res.status(500).json({ message: `Demo login error: ${error.message}` });
  }
};

export const logOut = async (req, res) => {
  try {
    const { maxAge, ...clearOpts } = getCookieOptions();
    res.clearCookie("token", clearOpts);
    return res.status(200).json({ message: "Logged out successfully" });
  } catch (error) {
    return res.status(500).json({ message: `Logout error: ${error.message}` });
  }
};
