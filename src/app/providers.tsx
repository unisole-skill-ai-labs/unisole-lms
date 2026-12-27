import React from "react";
import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "sonner";
import { store } from "./store";
import { ThemeProvider } from "../context/ThemeContext";

export interface AppProvidersProps {
  children: React.ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <Provider store={store}>
      <ThemeProvider>
        <BrowserRouter>
          {children}
          <Toaster
            position="bottom-right"
            richColors
            closeButton
            toastOptions={{
              className: "text-sm font-medium",
            }}
          />
        </BrowserRouter>
      </ThemeProvider>
    </Provider>
  );
}
