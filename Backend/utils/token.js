import jwt from "jsonwebtoken";

const genToken = async (userId) => {
    try {
        const token = await jwt.sign(
            { id: userId },
            process.env.JWT_SECRET_KEY,
            {
                expiresIn: "7d"
            }
        );
        return token;
    } catch (error) {
        console.error("Token generation error:", error);
    }
};

export default genToken;