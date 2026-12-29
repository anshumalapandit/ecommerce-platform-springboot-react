import React, { lazy, Suspense, useEffect } from 'react'
import { useDispatch } from 'react-redux'
import { verifyUserSession } from './store/actions'
import './App.css'
import Products from './components/products/Products'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Home from './components/home/Home'
import Navbar from './components/shared/Navbar'
import About from './components/About'
import Contact from './components/Contact'
import { Toaster } from 'react-hot-toast'
import Cart from './components/cart/Cart'
import Wishlist from './components/products/Wishlist'
import LogIn from './components/auth/LogIn'
import PrivateRoute from './components/PrivateRoute'
import Register from './components/auth/Register'
import Checkout from './components/checkout/Checkout'
import PaymentConfirmation from './components/checkout/PaymentConfirmation'
import AdminLayout from './components/admin/AdminLayout'
import Dashboard from './components/admin/dashboard/Dashboard'
import AdminProducts from './components/admin/products/AdminProducts'
import Sellers from './components/admin/sellers/Sellers'
import Category from './components/admin/categories/Category'
import Orders from './components/admin/orders/Orders'
import MyOrders from './components/checkout/MyOrders'
import { Navigate } from 'react-router-dom'

const BudgetPlanner = lazy(() => import('./components/products/BudgetPlanner'));
const SellerIntelligence = lazy(() => import('./components/admin/dashboard/SellerIntelligence'));
const loadFeature = component => <Suspense fallback={<p role="status" className="p-8 text-center">Loading feature…</p>}>{component}</Suspense>;

function App() {
  const dispatch = useDispatch();
  useEffect(() => { dispatch(verifyUserSession()); }, [dispatch]);
  return (
    <React.Fragment>
      <Router>
        <Navbar />
        <Routes>
          <Route path='/' element={ <Home />}/>
          <Route path='/products' element={ <Products />}/>
          <Route path='/about' element={ <About />}/>
          <Route path='/contact' element={ <Contact />}/>
          <Route path="/" element={<PrivateRoute guestShopping />}>
            <Route path="/cart" element={<Cart />} />
            <Route path="/wishlist" element={<Wishlist />} />
            <Route path="/budget-planner" element={loadFeature(<BudgetPlanner />)} />
          </Route>
          <Route path="/" element={<PrivateRoute customerOnly />}>
            <Route path='/checkout' element={ <Checkout />}/>
            <Route path='/order-confirm' element={ <PaymentConfirmation />}/>
            <Route path="/profile/orders" element={<MyOrders />} />
          </Route>

          <Route path='/' element={<PrivateRoute publicPage />}>
            <Route path='/login' element={ <LogIn />}/>
            <Route path='/register' element={ <Register />}/>
          </Route>

           <Route path='/' element={<PrivateRoute adminOnly />}>
            <Route path='/admin' element={ <AdminLayout />}>
            
              <Route path='' element={<Dashboard />} />
              <Route path='products' element={<AdminProducts />} />
              <Route path='sellers' element={<Sellers />} />
              <Route path='orders' element={<Orders />} />
              <Route path='categories' element={<Category />} />
            </Route>
          </Route>
          <Route path="/" element={<PrivateRoute sellerOnly />}>
            <Route path="/seller" element={<AdminLayout />}>
              <Route index element={<Navigate to="/seller/orders" replace />} />
              <Route path="products" element={<AdminProducts />} />
              <Route path="orders" element={<Orders />} />
              <Route path="intelligence" element={loadFeature(<SellerIntelligence />)} />
            </Route>
          </Route>
        </Routes>
      </Router>
      <Toaster position='bottom-center'/>
    </React.Fragment>
  )
}

export default App