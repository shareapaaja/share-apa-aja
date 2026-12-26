import { createRoot } from "react-dom/client";
import type { DesignEditorIntent } from "@canva/intents/design";
import { App } from "./app";

async function render() {
  const rootElement = document.getElementById("root");
  if (!rootElement) {
    throw new Error("Canva app root element was not found.");
  }

  createRoot(rootElement).render(<App />);
}

const designEditor: DesignEditorIntent = { render };
export default designEditor;

if (module.hot) {
  module.hot.accept("./app", render);
}