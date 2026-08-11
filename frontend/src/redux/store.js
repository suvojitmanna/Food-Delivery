import { configureStore, combineReducers } from "@reduxjs/toolkit";
import userReducer from "./userSlice";
import ownerReducer from "./ownerSlice";
import cartReducer from "./cartSlice";
import mapReducer from "./mapSlice";
import {
  persistStore,
  persistReducer,
} from "redux-persist";
import createWebStorage from "redux-persist/es/storage/createWebStorage";

const storage = createWebStorage("local");

// Persist USER but exclude socket
const userPersistConfig = {
  key: "user",
  storage,
  blacklist: ["socket"],
};

const rootReducer = combineReducers({
  user: persistReducer(userPersistConfig, userReducer),
  owner: ownerReducer,
  cart: cartReducer,
  map: mapReducer,
});

const persistConfig = {
  key: "root",
  storage,
  whitelist: ["user", "owner", "cart"],
};

const persistedReducer = persistReducer(
  persistConfig,
  rootReducer
);

export const store = configureStore({
  reducer: persistedReducer,

  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
});

export const persistor = persistStore(store);