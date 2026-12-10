import { lazy, Suspense, useState } from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { CartProvider } from './context/CartContext'
import { FavoritesProvider } from './context/FavoritesContext'
import { CompareProvider } from './context/CompareContext'
import Header from './components/Header'
import HomePage from './pages/HomePage'
import ShopPage from './pages/ShopPage'
import CartPage from './pages/CartPage'
import FavoritesPage from './pages/FavoritesPage'
import AuthPage from './pages/AuthPage'
import ProductPage from './pages/ProductPage'
import CheckoutPage from './pages/CheckoutPage'
import OrderSuccessPage from './pages/OrderSuccessPage'
import TrackingPage from './pages/TrackingPage'
import OrdersPage from './pages/OrdersPage'
import OrderDetailsPage from './pages/OrderDetailsPage'
import ProfilePage from './pages/ProfilePage'
import NotFoundPage from './pages/NotFoundPage'
import ScreensIndexPage from './pages/ScreensIndexPage'
import AboutPage from './pages/AboutPage'
import ProtectedRoute from './components/ProtectedRoute'
import AdminRoute from './components/AdminRoute'
import ChatWidget from './components/ChatWidget'
import CompareBar from './components/CompareBar'
import Footer from './components/Footer'
import RouteFallback from './components/RouteFallback'

// A page in its own chunk. React.lazy suspends on the first render even when the code is
// already loaded, and React then holds the content back for a moment after the placeholder.
// So a page whose module is ready (preload() below, or an earlier visit) renders directly;
// the choice is fixed for each mount, so the page is never swapped (and reset) under the user.
function lazyPage(load) {
  let Loaded = null
  const remember = (module) => {
    Loaded = module.default
    return module
  }
  const Lazy = lazy(() => load().then(remember))
  function Page(props) {
    const [Component] = useState(() => Loaded ?? Lazy)
    return <Component {...props} />
  }
  Page.preload = () => load().then(remember)
  return Page
}

// Pages in their own chunks: a visitor of the shop does not download the admin panel, the
// charts of the dashboard and analytics, Extras or the comparison table. Each chunk loads on
// the first visit of its page (RouteFallback meanwhile).
const ComparePage = lazyPage(() => import('./pages/ComparePage'))
const DashboardPage = lazyPage(() => import('./pages/DashboardPage'))
const ExtrasPage = lazyPage(() => import('./pages/ExtrasPage'))
// The admin panel: each section and the layout (AdminLayout has its own Suspense around them)
const AdminProductsPage = lazyPage(() => import('./pages/AdminProductsPage'))
const AdminLogsPage = lazyPage(() => import('./pages/AdminLogsPage'))
const AdminAnalyticsPage = lazyPage(() => import('./pages/AdminAnalyticsPage'))
const ADMIN_SECTIONS = [
  [/^\/admin\/logs\/?$/, AdminLogsPage],
  [/^\/admin\/analytics\/?$/, AdminAnalyticsPage],
  [/^\/admin\/?$/, AdminProductsPage],
]
// The layout comes together with the section it opens on, so the section does not show its
// own loading placeholder inside the freshly shown layout
const AdminLayout = lazyPage(() => {
  const section = ADMIN_SECTIONS.find(([pattern]) => pattern.test(window.location.pathname))?.[1]
  return Promise.all([import('./components/AdminLayout'), section?.preload().catch(() => {})]).then(([module]) => module)
})

// The site opened right on such a page: its code is prepared now, while the session is checked
// (index.html has already started the download, vite.config.js ROUTE_CHUNKS), so the page shows
// without the loading placeholder
const START_PAGES = [
  [/^\/compare\/?$/, [ComparePage]],
  [/^\/dashboard\/?$/, [DashboardPage]],
  [/^\/extras\/?$/, [ExtrasPage]],
  [/^\/admin\/?$/, [AdminLayout, AdminProductsPage]],
  [/^\/admin\/logs\/?$/, [AdminLayout, AdminLogsPage]],
  [/^\/admin\/analytics\/?$/, [AdminLayout, AdminAnalyticsPage]],
]
// A failed early load is not an error: the page loads again when it renders
START_PAGES.find(([pattern]) => pattern.test(window.location.pathname))?.[1].forEach((page) => page.preload().catch(() => {}))

// Design-system sheet (every component and state, three themes) to compare with the Figma
// screenshots 56 and 57. Dev server only: in a production build this is null and the page
// is not bundled.
const DevUiPage = import.meta.env.DEV ? lazy(() => import('./pages/DevUiPage')) : null

// Живе всередині BrowserRouter, тому може читати поточну адресу
function AppLayout() {
  const { pathname } = useLocation()
  const showHeader = pathname !== '/login'
  // The footer is only on Home, Shop (catalog and product page) and About us (DESIGN.md, section 7)
  const showFooter = pathname === '/' || pathname === '/shop' || pathname === '/about' || pathname.startsWith('/product/')

  // A column as tall as the screen at least, so the footer stays at the bottom of short pages
  return (
    <div className="flex min-h-dvh flex-col">
      {showHeader && <Header />}
      {/* One boundary for every lazy page: navigations run in a transition, so the current page
          stays on screen while the next chunk loads; the fallback shows only on a first load */}
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/product/:id" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/login" element={<AuthPage />} />
          <Route
            path="/favorites"
            element={
              <ProtectedRoute>
                <FavoritesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/compare"
            element={
              <ProtectedRoute>
                <ComparePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/checkout"
            element={
              <ProtectedRoute>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route path="/order-success" element={<OrderSuccessPage />} />
          <Route path="/tracking" element={<TrackingPage />} />
          <Route path="/tracking/:trackingNumber" element={<TrackingPage />} />
          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <OrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/:id"
            element={
              <ProtectedRoute>
                <OrderDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/extras"
            element={
              <ProtectedRoute>
                <ExtrasPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminLayout />
              </AdminRoute>
            }
          >
            <Route index element={<AdminProductsPage />} />
            <Route path="logs" element={<AdminLogsPage />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
          </Route>
          <Route path="/screens" element={<ScreensIndexPage />} />
          {DevUiPage && <Route path="/dev/ui" element={<DevUiPage />} />}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      {showFooter && <Footer />}
      {showHeader && <CompareBar />}
      {/* The chat button is on every screen, the log-in page included */}
      <ChatWidget />
    </div>
  )
}

function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <FavoritesProvider>
          <CompareProvider>
            <ToastProvider>
              <BrowserRouter>
                <AppLayout />
              </BrowserRouter>
            </ToastProvider>
          </CompareProvider>
        </FavoritesProvider>
      </CartProvider>
    </AuthProvider>
  )
}

export default App
