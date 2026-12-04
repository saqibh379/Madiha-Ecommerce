import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { appConfig } from "./config/appConfig";
import { applyEnvSeed } from "./config/applyEnvSeed";
import { SettingsProvider } from "./context/SettingsContext";
import { ProductProvider } from "./context/ProductContext";
import { CartProvider } from "./context/CartContext";
import { PromotionProvider } from "./context/PromotionContext";
import "./index.css";

applyEnvSeed();
document.title = appConfig.appName;
document.querySelector('meta[name="theme-color"]')?.setAttribute("content", appConfig.themeColor);
document
  .querySelector('meta[name="description"]')
  ?.setAttribute("content", `${appConfig.appName}. ${appConfig.tagline}`);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <SettingsProvider>
        <ProductProvider>
          <PromotionProvider>
            <CartProvider>
              <App />
            </CartProvider>
          </PromotionProvider>
        </ProductProvider>
      </SettingsProvider>
    </BrowserRouter>
  </StrictMode>,
);
