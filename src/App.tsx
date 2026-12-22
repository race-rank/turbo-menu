import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { CartProvider } from "@/contexts/CartContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { PokeProvider } from "@/contexts/PokeContext";
import { OrderTrackingProvider } from "@/contexts/OrderTrackingContext";
import { TableProvider } from '@/contexts/TableContext';
import { ShishaMasterCallProvider } from "@/contexts/ShishaMasterCallContext";
import { SeasonalThemeProvider } from "@/contexts/SeasonalThemeContext";
import { AdminGuard } from "@/components/AdminGuard";
import { OrderStatusTracker } from "@/components/OrderStatusTracker";
import { ToastRouteReset } from "@/components/ToastRouteReset";
import Index from "./pages/Index";
import RedirectPage from "./pages/RedirectPage";

// Index and RedirectPage stay eager: they are the first paint for guests.
// Everything below is off the guest path, so it must not ship in the entry chunk.
const Cart = lazy(() => import("./pages/Cart"));
const Admin = lazy(() => import("./pages/Admin"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const MenuManagement = lazy(() => import("./pages/MenuManagement"));
const Statistics = lazy(() => import("./pages/Statistics"));
const Account = lazy(() => import("./pages/Account"));
const MyOrders = lazy(() => import("./pages/MyOrders"));
const Friends = lazy(() => import("./pages/Friends"));
const FriendProfile = lazy(() => import("./pages/FriendProfile"));
const Drinks = lazy(() => import("./pages/Drinks"));

const queryClient = new QueryClient();

const RouteFallback = () => (
  <div className="min-h-screen flex items-center justify-center">
    <p className="text-lg text-turbo-muted">Loading…</p>
  </div>
);

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <PokeProvider>
            <CartProvider>
              <TableProvider>
                <OrderTrackingProvider>
                <ShishaMasterCallProvider>
                  <Toaster />
                  <Sonner />
                  <BrowserRouter>
                    <ToastRouteReset />
                    <SeasonalThemeProvider>
                    <Suspense fallback={<RouteFallback />}>
                      <Routes>
                        <Route path="/" element={<RedirectPage />} />
                        <Route path="/cart" element={<Cart />} />
                        <Route path="/hookah-bar-admin" element={<AdminLogin />} />
                        <Route
                          path="/admin"
                          element={
                            <AdminGuard>
                              <Admin />
                            </AdminGuard>
                          }
                        />
                        <Route
                          path="/menu-management"
                          element={
                            <AdminGuard>
                              <MenuManagement />
                            </AdminGuard>
                          }
                        />
                        <Route
                          path="/statistics"
                          element={
                            <AdminGuard>
                              <Statistics />
                            </AdminGuard>
                          }
                        />
                        <Route path="/account" element={<Account />} />
                        <Route path="/my-orders" element={<MyOrders />} />
                        <Route path="/friends" element={<Friends />} />
                        <Route path="/friends/:uid" element={<FriendProfile />} />
                        <Route path="/drinks" element={<Drinks />} />
                        <Route path="/drinks/:tableId" element={<Drinks />} />
                        <Route path="*" element={<Index />} />
                      </Routes>
                    </Suspense>
                    <OrderStatusTracker />
                    </SeasonalThemeProvider>
                  </BrowserRouter>
                </ShishaMasterCallProvider>
                </OrderTrackingProvider>
              </TableProvider>
            </CartProvider>
          </PokeProvider>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;