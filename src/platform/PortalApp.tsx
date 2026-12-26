import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
  NavLink,
  useLocation,
  Link,
} from "react-router-dom";
import {
  LayoutDashboard,
  Plane,
  Users,
  Briefcase,
  Wallet,
  Files,
  BarChart3,
  Bell,
  Settings,
  Shield,
  LogOut,
  Menu,
  X,
  UserRound,
  Globe,
  Image,
  MessageSquare,
  CalendarDays,
} from "lucide-react";
import type { ReactNode } from "react";
import { useLanguage, LanguageSwitch } from "../lib/language";
import { AuthProvider, useAuth } from "./auth";
import { supabase, roles, rpc } from "./api";
import { Brand } from "../components/Shared";
import { Loading, ErrorBox } from "./UI";
import AuthPage from "./AuthPage";
import Dashboard from "./Dashboard";
import ResourcePage from "./ResourcePage";
import BookingForm from "./BookingForm";
import BookingDetail from "./BookingDetail";
import KhataStatement from "./KhataStatement";
import DailyExpenses from "./DailyExpenses";
import AgencyOwes from "./AgencyOwes";
import Reports from "./Reports";
import { ProfilePage, SettingsPage } from "./AccountPages";
import PackagesPage from "./PackagesPage";
import "./portal.css";
const all = [
  "super_admin",
  "admin",
  "booking_staff",
  "accounts_staff",
  "visa_staff",
  "customer",
];
const nav = [
  ["", "Dashboard", LayoutDashboard, all],
  ["bookings", "Tickets / Bookings", Plane, all],
  [
    "customers",
    "Customers",
    Users,
    roles.operations.concat("accounts_staff", "visa_staff"),
  ],
  ["departures", "Upcoming Departures", CalendarDays, all],
  ["documents", "Documents", Files, roles.documents.concat("customer")],
  ["payments", "Money Received (وصول)", Wallet, roles.finance.concat("customer")],
  ["refunds", "Refunds", Wallet, roles.finance.concat("customer")],
  ["daily-expenses", "Daily Expenses (روزانہ خرچ)", Briefcase, roles.finance],
  ["payables", "Agency Owes (ہمارے ذمے)", Wallet, roles.finance],
  ["expenses", "Supplier Costs (per ticket)", Briefcase, roles.finance],
  ["reports", "Reports", BarChart3, roles.finance],
  [
    "statement",
    "Customer Khata (کھاتہ)",
    BarChart3,
    roles.finance.concat("customer"),
  ],
  ["packages", "Tour Packages", Globe, roles.admin],
  ["services", "Services", Briefcase, roles.admin],
  ["gallery", "Gallery", Image, roles.admin],
  ["reviews", "Reviews", MessageSquare, roles.admin],
  ["staff", "Staff & Roles", Shield, ["super_admin"]],
  ["audit", "Audit Log", Shield, roles.admin],
  ["notifications", "Notifications", Bell, all],
  ["settings", "Website & integrations", Settings, roles.admin],
  ["profile", "My profile", UserRound, all],
] as const;
function Guard({
  allowed = all,
  children,
}: {
  allowed?: readonly string[];
  children?: ReactNode;
}) {
  const { session, profile, loading, error } = useAuth();
  const location = useLocation();
  const { t } = useLanguage();
  if (loading) return <Loading />;
  if (!session)
    return (
      <Navigate
        to={
          "/auth/login?next=" +
          encodeURIComponent(location.pathname + location.search)
        }
        replace
      />
    );
  if (error || !profile?.active)
    return <ErrorBox error={error || "Account unavailable"} />;
  if (!allowed.includes(profile.role))
    return (
      <div className="p-card p-pad">
        <h1>{t("Access restricted")}</h1>
        <Link to="/portal">{t("Back to dashboard")}</Link>
      </div>
    );
  return children || <Outlet />;
}
function Layout() {
  const { t } = useLanguage(),
    { profile } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false),
    [unread, setUnread] = useState(0);
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    let active = true,
      last = 0;
    const refresh = async (force = false) => {
      if (!force && Date.now() - last < 90000) return;
      last = Date.now();
      try {
        await rpc("reconcile_notifications");
        const { count, error } = await supabase!
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .is("read_at", null)
          .is("resolved_at", null);
        if (!error && active) setUnread(count || 0);
      } catch {
        /* Each page displays its own data errors; focus refresh is best effort. */
      }
    };
    const focus = () => refresh(),
      changed = () => refresh(true);
    refresh(true);
    window.addEventListener("focus", focus);
    window.addEventListener("agency-data-changed", changed);
    return () => {
      active = false;
      window.removeEventListener("focus", focus);
      window.removeEventListener("agency-data-changed", changed);
    };
  }, [profile?.id]);
  return (
    <div className="portal p-shell">
      <aside className={`p-sidebar ${open ? "open" : ""}`}>
        <Brand light />
        <p className="p-sidebar-label">
          {t(
            profile?.role === "customer"
              ? "CUSTOMER PORTAL"
              : "AGENCY WORKSPACE",
          )}
        </p>
        <nav aria-label={t("Portal navigation")}>
          {nav
            .filter((n) => n[3].includes(profile?.role as never))
            .map(([path, label, Icon]) => (
              <NavLink key={path} to={"/portal/" + path} end={path === ""}>
                <Icon size={18} />
                {t(label)}
              </NavLink>
            ))}
        </nav>
        <a className="p-site-link" href="/">
          <Globe size={17} />
          {t("Public website")}
        </a>
      </aside>
      {open && (
        <button
          className="p-overlay"
          aria-label={t("Close menu")}
          onClick={() => setOpen(false)}
        />
      )}
      <div className="p-main">
        <header className="p-top">
          <button
            className="p-mobile-menu"
            aria-label={t("Open menu")}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
          <div className="p-top-greeting">
            <strong>{profile?.full_name}</strong>
            <span>{t((profile?.role || "").replaceAll("_", " "))}</span>
          </div>
          <LanguageSwitch />
          <Link
            className="p-notification-icon"
            to="/portal/notifications"
            aria-label={t("Notifications") + ": " + unread}
          >
            <Bell size={21} />
            {unread > 0 && <b>{unread > 99 ? "99+" : unread}</b>}
          </Link>
          <button
            aria-label={t("Sign out")}
            onClick={async () => {
              await supabase?.auth.signOut();
              window.location.assign("/auth/login");
            }}
          >
            <LogOut size={20} />
          </button>
        </header>
        <main id="main" className="p-content">
          <Outlet />
        </main>
        <footer className="p-portal-footer">
          © Mustaqim Air Services · {t("Timergara, Lower Dir")}{" "}
          <a href="/privacy.html">{t("Privacy Policy")}</a>
        </footer>
      </div>
    </div>
  );
}
export default function PortalApp() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/auth/:mode" element={<AuthPage />} />
          <Route path="/packages" element={<PackagesPage />} />
          <Route path="/packages/:id" element={<PackagesPage />} />
          <Route element={<Guard />}>
            <Route path="/portal" element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route
                path="bookings/new"
                element={
                  <Guard allowed={roles.operations.concat("customer")}>
                    <BookingForm />
                  </Guard>
                }
              />
              <Route path="bookings/:id" element={<BookingDetail />} />
              <Route
                path="departures"
                element={<ResourcePage resource="bookings" departures />}
              />
              <Route
                path="reports"
                element={
                  <Guard allowed={roles.finance}>
                    <Reports />
                  </Guard>
                }
              />
              <Route
                path="statement"
                element={
                  <Guard allowed={roles.finance.concat("customer")}>
                    <KhataStatement />
                  </Guard>
                }
              />
              <Route
                path="daily-expenses"
                element={
                  <Guard allowed={roles.finance}>
                    <DailyExpenses />
                  </Guard>
                }
              />
              <Route
                path="payables"
                element={
                  <Guard allowed={roles.finance}>
                    <AgencyOwes />
                  </Guard>
                }
              />
              <Route path="profile" element={<ProfilePage />} />
              <Route
                path="settings"
                element={
                  <Guard allowed={roles.admin}>
                    <SettingsPage />
                  </Guard>
                }
              />
              {nav
                .filter(
                  (n) =>
                    ![
                      "",
                      "departures",
                      "reports",
                      "statement",
                      "profile",
                      "settings",
                    ].includes(n[0]),
                )
                .map(([path, , , allowed]) => (
                  <Route
                    key={path}
                    path={path}
                    element={
                      <Guard allowed={allowed}>
                        <ResourcePage resource={path} />
                      </Guard>
                    }
                  />
                ))}
              <Route path="*" element={<Navigate to="/portal" replace />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
