import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { DeliveryZonesProvider } from "./context/DeliveryZonesContext.jsx";
import "./styles.css";

class AppErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <main className="error-boundary" role="alert">
          <h1>HarvestLink could not load</h1>
          <pre>{this.state.error.message}</pre>
        </main>
      );
    }

    return this.props.children;
  }
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <DeliveryZonesProvider>
        <App />
      </DeliveryZonesProvider>
    </AppErrorBoundary>
  </React.StrictMode>,
);
