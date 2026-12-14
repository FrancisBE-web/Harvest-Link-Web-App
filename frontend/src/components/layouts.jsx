import React, { useState } from "react";
import { Brand, Button, Icon } from "./primitives.jsx";
import { readRoute } from "../utils/routes.js";
export function AppHeader({ go, user, role, onSignOut }) {
  const [menu, setMenu] = useState(false);
  const links =
    user?.role === "SUPPLIER"
      ? [
          ["My batches", "supplier"],
          ["Post produce", "post-produce"],
          ["Account", "account"],
        ]
      : user?.role === "COORDINATOR"
        ? [
            ["Batches", "coordinator"],
            ["Issues", "coordinator-batch"],
            ["Account", "account"],
          ]
        : [
            ["Marketplace", "market"],
            ["My orders", "orders"],
            ["Account", "account"],
          ];
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Brand onClick={() => go(user ? role : "welcome")} />
        <nav className="desktop-nav" aria-label="Main navigation">
          {links.map(([label, path]) => (
            <button
              key={label}
              className={readRoute().startsWith(path) ? "active" : ""}
              onClick={() => go(path)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="header-actions">
          {user ? (
            <>
              <span className="user-chip">
                <span className="avatar">{user.name?.slice(0, 1) || "H"}</span>
                <span>{user.name || "HarvestLink user"}</span>
              </span>
              <button
                className="icon-button signout"
                onClick={onSignOut}
                aria-label="Sign out"
              >
                <Icon name="close" size={18} />
              </button>
            </>
          ) : (
            <Button kind="outline" onClick={() => go("welcome")}>
              Log in
            </Button>
          )}
        </div>
        <button
          className="menu-button"
          aria-label={menu ? "Close menu" : "Open menu"}
          onClick={() => setMenu(!menu)}
        >
          <Icon name={menu ? "close" : "menu"} />
        </button>
      </div>
      {menu && (
        <nav className="mobile-menu">
          {links.map(([label, path]) => (
            <button
              key={label}
              onClick={() => {
                go(path);
                setMenu(false);
              }}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}

export function MobileNav({ go, route, user, role }) {
  const items =
    role === "supplier"
      ? [
          ["Batches", "supplier", "market"],
          ["Post", "post-produce", "plus"],
          ["Account", "account", "account"],
        ]
      : role === "coordinator"
        ? [
            ["Batches", "coordinator", "market"],
            ["Issues", "coordinator-batch", "alert"],
            ["Account", "account", "account"],
          ]
        : [
            ["Market", "market", "market"],
            ["My orders", "orders", "orders"],
            ["Account", "account", "account"],
          ];
  if (["welcome", "create-account", "batch", "reserve"].includes(route)) return null;
  return (
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {items.map(([label, path, icon]) => (
        <button
          key={label}
          className={route === path ? "active" : ""}
          onClick={() => (user || path === "market" ? go(path) : go("welcome"))}
        >
          <Icon name={icon} size={19} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

export function DashboardLayout({
  role,
  title,
  subtitle,
  children,
  go,
  active = "home",
}) {
  const roleLinks =
    role === "Supplier"
      ? []
      : [
          ["Batches", "coordinator"],
          ["Alerts and issues", "coordinator-batch"],
          ["Buyers and suppliers", "coordinator"],
          ["Listings", "coordinator"],
        ];
  return (
    <div
      className={`dashboard-layout ${role === "Supplier" ? "dashboard-supplier-layout" : ""}`}
    >
      {role !== "Supplier" && (
        <aside className="dashboard-sidebar">
          <Brand light onClick={() => go("coordinator")} />
          <nav aria-label={`${role} navigation`}>
            {roleLinks.map(([label, path]) => (
              <button
                key={label}
                className={active === path ? "active" : ""}
                onClick={() => go(path)}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="sidebar-footer">
            Signed in as coordinator.
            <br />
            Your HarvestLink workspace.
          </div>
        </aside>
      )}
      <section className="dashboard-content">
        <div className="dashboard-head">
          <div>
            <span className="eyebrow">{role.toUpperCase()} WORKSPACE</span>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
        </div>
        {children}
      </section>
    </div>
  );
}
