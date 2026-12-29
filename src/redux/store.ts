import { configureStore } from "@reduxjs/toolkit";
import uiReducer from "./features/uiSlice";
import { crmApi } from "./services/crmApi";

export function makeStore() {
  return configureStore({
    reducer: {
      ui: uiReducer,
      [crmApi.reducerPath]: crmApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(crmApi.middleware),
    devTools: process.env.NODE_ENV !== "production",
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
