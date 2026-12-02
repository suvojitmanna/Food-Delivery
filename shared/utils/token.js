import jwt from "jsonwebtoken";

const genToken = async (userId) => {
  if (!userId) {
    throw new Error("Cannot generate token without a user ID");
  }
  const secret = process.env.JWT_SECRET_KEY?.trim();
  if (!secret) {
    throw new Error("JWT_SECRET_KEY is not configured");
  }

  return jwt.sign({ id: userId.toString() }, secret, {
    expiresIn: "7d",
  });
};

export default genToken;
