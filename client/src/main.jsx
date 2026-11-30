import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import SpaceBackground from "./components/SpaceBackground";
import { WarpProvider } from "./components/Warp";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      {/* Animated starfield behind the public pages only */}
      <SpaceBackground />
      <AuthProvider>
        <WarpProvider>
          <App />
        </WarpProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
