import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import CartProvider from "./cart/CartProvider";
// Design tokens first: they define the CSS custom properties consumed by
// tailwind.config.js theme extensions and by components in later steps.
import "./design/tokens.css";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      {/* One cart provider for the whole app: StoreShell's badge and the
          checkout page read the same state, so they can never disagree. */}
      <CartProvider>
        <App />
      </CartProvider>
    </BrowserRouter>
  </React.StrictMode>
);
