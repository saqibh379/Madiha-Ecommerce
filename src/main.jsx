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
import { HeroProvider } from "./context/HeroContext";
import { ModalProvider } from "./context/ModalContext";
import { ToastProvider } from "./context/ToastContext";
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
      <ToastProvider>
        <SettingsProvider>
          <ProductProvider>
            <PromotionProvider>
              <ModalProvider>
                <HeroProvider>
                  <CartProvider>
                    <App />
                  </CartProvider>
                </HeroProvider>
              </ModalProvider>
            </PromotionProvider>
          </ProductProvider>
        </SettingsProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
);
