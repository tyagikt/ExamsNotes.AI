const PLACEHOLDER_PATTERNS = [
  /^enter\s+your/i,
  /^your[_-]/i,
  /^replace[_-]/i,
];

export const isConfiguredValue = (val) => {
  if (!val || typeof val !== "string") return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  return !PLACEHOLDER_PATTERNS.some((re) => re.test(trimmed));
};

export const isMongoConfigured = () => {
  const url = process.env.MONGODB_URL;
  return (
    isConfiguredValue(url) &&
    (url.trim().startsWith("mongodb://") || url.trim().startsWith("mongodb+srv://"))
  );
};

export const isGeminiConfigured = () => isConfiguredValue(process.env.GEMINI_API_KEY);

export const getJwtSecret = () => {
  return isConfiguredValue(process.env.JWT_SECRET)
    ? process.env.JWT_SECRET
    : "examnotes-local-dev-secret-change-in-prod";
};
