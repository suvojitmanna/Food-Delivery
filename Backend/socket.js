import User from "./models/user.model.js";

export const socketHandler = (io) => {
    io.on("connection", (socket) => {
        socket.on("identity", async ({ userId }) => {
            try {
                const user = await User.findByIdAndUpdate(userId, {
                    socketId: socket.id,
                    isOnline: true,
                }, { new: true, }
                );
                if (!user) {
                    console.log("USER NOT FOUND");
                    return;
                }
            } catch (error) {
                console.error("UPDATE ERROR:", error);
            }
        });

        socket.on("disconnect", async () => {
            try {
                const user = await User.findOneAndUpdate(
                    { socketId: socket.id },
                    {
                        socketId: null,
                        isOnline: false,
                    }, { new: true }
                );
            } catch (error) {
                console.error(error);
            }
        });
    });
};