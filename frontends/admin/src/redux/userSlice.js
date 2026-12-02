import { createSlice } from "@reduxjs/toolkit";

const getInitialTheme = () => {
    if (typeof window === "undefined") return "light";
    try {
        const savedTheme = localStorage.getItem("theme");
        if (savedTheme === "dark" || savedTheme === "light") {
            return savedTheme;
        }
        if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
            return "dark";
        }
    } catch {
        return "light";
    }
    return "light";
};

const userSlice = createSlice({
    name: "user",

    initialState: {
        userData: null,
        userLoading: false,
        theme: getInitialTheme()
    },

    reducers: {
        toggleTheme: (state) => {
            state.theme = state.theme === "dark" ? "light" : "dark";
            if (typeof window !== "undefined") {
                localStorage.setItem("theme", state.theme);
                if (state.theme === "dark") {
                    document.documentElement.classList.add("dark");
                } else {
                    document.documentElement.classList.remove("dark");
                }
            }
        },

        setTheme: (state, action) => {
            state.theme = action.payload;
            if (typeof window !== "undefined") {
                if (state.theme === "dark") {
                    document.documentElement.classList.add("dark");
                } else {
                    document.documentElement.classList.remove("dark");
                }
            }
        },

        setUserData: (state, action) => {
            state.userData = action.payload;
        },

        setUserLoading: (state, action) => {
            state.userLoading = action.payload;
        },
    },
});

export const {
    setUserData,
    setUserLoading,
    toggleTheme,
    setTheme,
} = userSlice.actions;

export default userSlice.reducer;