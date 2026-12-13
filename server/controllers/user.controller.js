import { findUserById } from "../services/dataStore.js";

export const getCurrentUser = async (req, res) => {
  try {
    const user = await findUserById(req.userId);
    if (!user) {
      return res.status(404).json({ message: "Current user is not found" });
    }
    return res.status(200).json(user);
  } catch (error) {
    return res.status(500).json({ message: `getCurrentUser error: ${error.message}` });
  }
};
