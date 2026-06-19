import { createRoot } from "react-dom/client";
import "./fonts.css";
import "@cartis/react/styles.css";
import "./app.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<App />);
