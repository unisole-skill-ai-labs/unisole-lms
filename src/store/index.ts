import { configureStore, Middleware } from "@reduxjs/toolkit";
import authReducer, { logout, setCredentials } from "./authSlice";
import { apiSlice } from "./apiSlice";

const authApiResetMiddleware: Middleware = (storeApi) => (next) => (action) => {
  const prevAuth = (storeApi.getState() as { auth?: { isAuthenticated?: boolean; user?: { id?: string } } })?.auth;
  const result = next(action);
  if (logout.match(action) && prevAuth?.isAuthenticated) {
    storeApi.dispatch(apiSlice.util.resetApiState());
  } else if (
    setCredentials.match(action) &&
    prevAuth?.user?.id &&
    prevAuth.user.id !== action.payload?.user?.id
  ) {
    storeApi.dispatch(apiSlice.util.resetApiState());
  }
  return result;
};

export const store = configureStore({
  reducer: {
    auth: authReducer,
    [apiSlice.reducerPath]: apiSlice.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(apiSlice.middleware, authApiResetMiddleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

