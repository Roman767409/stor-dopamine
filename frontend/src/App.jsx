import { lazy, Suspense } from 'react'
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
import ComparePage from './pages/ComparePage'
import AuthPage from './pages/AuthPage'
import ProductPage from './pages/ProductPage'
import CheckoutPage from './pages/CheckoutPage'
import OrderSuccessPage from './pages/OrderSuccessPage'
import TrackingPage from './pages/TrackingPage'
import OrdersPage from './pages/OrdersPage'
import OrderDetailsPage from './pages/OrderDetailsPage'
import DashboardPage from './pages/DashboardPage'
import ProfilePage from './pages/ProfilePage'
import ExtrasPage from './pages/ExtrasPage'
import AdminProductsPage from './pages/AdminProductsPage'
import AdminLogsPage from './pages/AdminLogsPage'
import AdminAnalyticsPage from './pages/AdminAnalyticsPage'
import NotFoundPage from './pages/NotFoundPage'
import ScreensIndexPage from './pages/ScreensIndexPage'
import AboutPage from './pages/AboutPage'
import ProtectedRoute from './components/ProtectedRoute'
import AdminRoute from './components/AdminRoute'
import AdminLayout from './components/AdminLayout'
import ChatWidget from './components/ChatWidget'
import CompareBar from './components/CompareBar'
import Footer from './components/Footer'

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
        {DevUiPage && (
          <Route
            path="/dev/ui"
            element={
              <Suspense fallback={null}>
                <DevUiPage />
              </Suspense>
            }
          />
        )}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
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
