import React, { useEffect, useState } from "react";
import { authApi, clearSession, getStoredSession, harvestApi } from "./api.js";
import { designBatches } from "./data.js";
import { useDeliveryZones } from "./hooks/useDeliveryZones.js";
import { toBatchView } from "./utils/adapters.js";
import { preview } from "./config/preview.js";
import { Icon, AccessWall, UnavailablePage } from "./components/primitives.jsx";
import { AppHeader, MobileNav } from "./components/layouts.jsx";
import { Welcome, CreateAccount } from "./pages/auth.jsx";
import { Marketplace, BatchDetails, Reserve } from "./pages/marketplace.jsx";
import { Orders, ReportIssue, BatchEmpty, Account } from "./pages/buyer.jsx";
import { SupplierHome, SupplierBatch, PostProduce } from "./pages/supplier.jsx";
import { CoordinatorDashboard, CoordinatorBatch } from "./pages/coordinator.jsx";
import {
  CoordinatorInvite,
  ForgotPassword,
  PasswordChanged,
  PasswordReset,
  VerifyPhone,
} from "./pages/authFlows.jsx";
import { useRoute } from "./hooks/useRoute.js";

export default function App() {
  const [route, routeGo] = useRoute();
  const [user, setUser] = useState(() => getStoredSession()?.user ?? null);
  const [pendingVerificationPhone, setPendingVerificationPhone] = useState("");
  const [pendingResetPhone, setPendingResetPhone] = useState("");
  const [notice, setNotice] = useState("");
  const { selectedZoneId } = useDeliveryZones();
  const [liveBatches, setLiveBatches] = useState([]);
  const [batchesLoading, setBatchesLoading] = useState(false);
  const [batchesError, setBatchesError] = useState("");
  const [previewRole, setPreviewRole] = useState(() => {
    if (!preview) return null;
    const queryRole = new URLSearchParams(window.location.search).get("preview");
    const routeParts = route.split("/");
    const routeRole = routeParts[0] === "dev-preview" ? routeParts[1] : null;
    const role = queryRole || routeRole;
    return ["buyer", "supplier"].includes(role) ? role : null;
  });
  const [activeBatch, setActiveBatch] = useState(preview ? designBatches[0] : null);

  useEffect(() => {
    if (!getStoredSession()?.token) return undefined;
    let active = true;
    authApi
      .me()
      .then((profile) => {
        if (active && profile) setUser(profile);
      })
      .catch(() => {
        clearSession();
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const onLoginSuccess = (session) => {
    setUser(session.user);
    setNotice("");
    routeGo(session.user.role.toLowerCase());
  };

  const signOut = async () => {
    try {
      await authApi.logout();
    } catch {
      clearSession();
    } finally {
      setUser(null);
      go("welcome");
    }
  };
  const batches = preview ? designBatches : liveBatches;

  useEffect(() => {
    if (preview) return undefined;
    let active = true;
    setBatchesLoading(true);
    setBatchesError("");
    harvestApi
      .browse({ zoneId: selectedZoneId })
      .then((records) => {
        if (active) setLiveBatches(records.map(toBatchView));
      })
      .catch((error) => {
        if (active) {
          setLiveBatches([]);
          setBatchesError(error.message);
        }
      })
      .finally(() => {
        if (active) setBatchesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedZoneId]);
  const isPreviewOnly = preview && Boolean(previewRole) && !user;
  const previewUser = isPreviewOnly
    ? {
        role: previewRole.toUpperCase(),
        name: `${previewRole === "buyer" ? "Buyer" : "Supplier"} preview`,
        business: `${previewRole === "buyer" ? "Buyer" : "Supplier"} design preview`,
        zone: "Woji",
        phone: "",
      }
    : null;
  const viewUser = user || previewUser;
  const isBuyer = user?.role === "BUYER" || (isPreviewOnly && previewRole === "buyer");
  const isSupplier =
    user?.role === "SUPPLIER" || (isPreviewOnly && previewRole === "supplier");
  const go = (next) => {
    if (
      preview &&
      previewRole &&
      !new URLSearchParams(window.location.search).has("preview")
    ) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}?preview=${previewRole}${window.location.hash}`,
      );
    }
    routeGo(next);
  };
  const startPreview = (role) => {
    if (!preview || !["buyer", "supplier"].includes(role)) return;
    setPreviewRole(role);
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?preview=${role}${window.location.hash}`,
    );
    routeGo(role);
  };
  const exitPreview = () => {
    setPreviewRole(null);
    setUser(null);
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.hash}`,
    );
    routeGo("welcome");
  };

  const protectedGo = (path) => {
    if (!user && !isPreviewOnly) {
      setNotice("Sign in to continue with this action.");
      go("welcome");
      return;
    }
    go(path);
  };

  useEffect(() => {
    const [path, id] = route.split("/");
    if (["batch", "reserve"].includes(path) && id) {
      const found = batches.find((batch) => batch.id === id);
      if (found) setActiveBatch(found);
      else if (!preview) {
        let active = true;
        harvestApi
          .getBatch(id)
          .then((record) => {
            if (active) setActiveBatch(toBatchView(record));
          })
          .catch((error) => {
            if (active) setNotice(error.message);
          });
        return () => {
          active = false;
        };
      }
    }
  }, [route, batches]);

  const routeView = () => {
    const [routePath, previewPathRole] = route.split("/");
    const path =
      routePath === "dev-preview" ? previewPathRole || "dev-preview" : routePath;
    if (path === "dev-preview")
      return preview ? (
        <DevelopmentPreview onSelect={startPreview} />
      ) : (
        <Welcome go={go} onLoginSuccess={onLoginSuccess} />
      );
    if (path === "welcome" || path === "")
      return (
        <Welcome
          go={go}
          notice={notice}
          clearNotice={() => setNotice("")}
          onLoginSuccess={onLoginSuccess}
        />
      );
    if (path === "login-error")
      return (
        <Welcome
          go={go}
          loginError
          notice={notice}
          clearNotice={() => setNotice("")}
          onLoginSuccess={onLoginSuccess}
        />
      );
    if (path === "create-account")
      return <CreateAccount go={go} onRegistered={setPendingVerificationPhone} />;
    if (path === "forgot-password")
      return <ForgotPassword go={go} onCodeRequested={setPendingResetPhone} />;
    if (path === "verify-phone")
      return (
        <VerifyPhone
          go={go}
          phoneNumber={pendingVerificationPhone}
          onVerified={() => setNotice("Phone verified. Log in to continue.")}
        />
      );
    if (path === "password-reset")
      return <PasswordReset go={go} phoneNumber={pendingResetPhone} />;
    if (path === "password-changed") return <PasswordChanged go={go} />;
    if (path === "coordinator-invite")
      return <CoordinatorInvite go={go} token={route.split("/")[1]} />;
    if (path === "market")
      return (
        <Marketplace
          batches={batches}
          loading={batchesLoading}
          error={batchesError}
          go={go}
          openBatch={(b) => {
            setActiveBatch(b);
            go(`batch/${b.id}`);
          }}
          protectedGo={protectedGo}
        />
      );
    if (path === "batch")
      return activeBatch ? (
        <BatchDetails
          batch={activeBatch}
          go={go}
          protectedGo={protectedGo}
          setNotice={setNotice}
        />
      ) : (
        <UnavailablePage title="Live batch details are not connected yet." go={go} />
      );
    if (path === "reserve")
      return !user && !isPreviewOnly ? (
        <AccessWall go={go} />
      ) : activeBatch ? (
        <Reserve
          batch={activeBatch}
          go={go}
          setNotice={setNotice}
          previewOnly={isPreviewOnly}
        />
      ) : (
        <UnavailablePage title="Reservation data is not connected yet." go={go} />
      );
    if (["orders", "report", "batch-empty", "account"].includes(path)) {
      if (!user && !isPreviewOnly) return <AccessWall go={go} />;
      if (isPreviewOnly && path !== "account" && !isBuyer) return <AccessWall go={go} />;
      if (path === "orders")
        return <Orders go={go} setNotice={setNotice} previewOnly={isPreviewOnly} />;
      if (path === "report")
        return preview ? (
          <ReportIssue go={go} setNotice={setNotice} />
        ) : (
          <UnavailablePage title="Order details are not connected yet." go={go} />
        );
      if (path === "batch-empty")
        return preview ? (
          <BatchEmpty go={go} setNotice={setNotice} previewOnly={isPreviewOnly} />
        ) : (
          <UnavailablePage title="Reservation details are not connected yet." go={go} />
        );
      return (
        <Account
          user={viewUser}
          go={go}
          setNotice={setNotice}
          onSignOut={isPreviewOnly ? exitPreview : signOut}
        />
      );
    }
    if (["buyer", "supplier", "coordinator"].includes(path)) {
      if (path === "buyer" && !isBuyer) return <AccessWall go={go} />;
      if (path === "supplier" && !isSupplier) return <AccessWall go={go} />;
      if (path === "coordinator" && (!user || user.role.toLowerCase() !== path))
        return <AccessWall go={go} />;
      if (path === "supplier")
        return <SupplierHome batches={batches} go={go} protectedGo={protectedGo} />;
      if (path === "coordinator")
        return (
          <CoordinatorDashboard batches={batches} go={go} protectedGo={protectedGo} />
        );
      return <Orders go={go} setNotice={setNotice} previewOnly={isPreviewOnly} />;
    }
    if (path === "supplier-batch")
      return !isSupplier ? (
        <AccessWall go={go} />
      ) : preview ? (
        <SupplierBatch batch={activeBatch} go={go} setNotice={setNotice} />
      ) : (
        <UnavailablePage title="Supplier batch data is not connected yet." go={go} />
      );
    if (path === "post-produce")
      return isSupplier ? (
        <PostProduce go={go} setNotice={setNotice} previewOnly={isPreviewOnly} />
      ) : (
        <AccessWall go={go} />
      );
    if (path === "coordinator-batch")
      return user?.role !== "COORDINATOR" ? (
        <AccessWall go={go} />
      ) : preview ? (
        <CoordinatorBatch batch={activeBatch} go={go} setNotice={setNotice} />
      ) : (
        <UnavailablePage title="Coordinator batch data is not connected yet." go={go} />
      );
    return <Welcome go={go} />;
  };

  const [routeRoot, routeRole] = route.split("/");
  const path = routeRoot === "dev-preview" ? routeRole || "dev-preview" : routeRoot;
  const authPage = [
    "welcome",
    "dev-preview",
    "login-error",
    "create-account",
    "forgot-password",
    "verify-phone",
    "password-reset",
    "password-changed",
    "coordinator-invite",
  ].includes(path);
  const role = viewUser?.role?.toLowerCase();
  const showTopNavigation = !authPage && role !== "coordinator";
  return (
    <div className={`app-shell ${authPage ? "app-auth" : ""}`}>
      {showTopNavigation && (
        <AppHeader
          go={go}
          user={viewUser}
          role={role}
          onSignOut={
            isPreviewOnly
              ? exitPreview
              : signOut
          }
        />
      )}
      {isPreviewOnly && (
        <div className="preview-notice" role="status">
          <span className="preview-dot" />
          Development preview · {previewRole} · sample Figma data · no actions are saved
          <button
            onClick={() => startPreview(previewRole === "buyer" ? "supplier" : "buyer")}
          >
            Switch to {previewRole === "buyer" ? "Supplier" : "Buyer"}
          </button>
          <button onClick={exitPreview}>Exit preview</button>
        </div>
      )}
      <main className={`page-area ${authPage ? "page-auth" : ""}`}>{routeView()}</main>
      {!authPage && <MobileNav go={go} route={path} user={viewUser} role={role} />}
      {notice && !authPage && (
        <div className="toast" role="status">
          {notice}
          <button onClick={() => setNotice("")} aria-label="Dismiss">
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

function DevelopmentPreview({ onSelect }) {
  return (
    <section className="development-preview-picker" aria-labelledby="preview-title">
      <span className="eyebrow">LOCAL DEVELOPMENT ONLY</span>
      <h1 id="preview-title">Preview HarvestLink screens</h1>
      <p>
        Inspect the designed Buyer and Supplier screens with sample Figma records. This
        does not sign you in, call protected APIs, or save changes.
      </p>
      <div>
        <button onClick={() => onSelect("buyer")}>Preview as Buyer</button>
        <button onClick={() => onSelect("supplier")}>Preview as Supplier</button>
      </div>
    </section>
  );
}
