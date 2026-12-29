import { useSelector, useDispatch } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { verifyUserSession } from '../store/actions';
import { isPlannerCustomer, canBrowseShopping, loginDestination } from '../utils/plannerAccess';

const PrivateRoute = ({ publicPage = false, adminOnly = false, sellerOnly = false, customerOnly = false, guestShopping = false }) => {
    const { user, sessionChecking, sessionError } = useSelector(state => state.auth);
    const dispatch = useDispatch();
    const location = useLocation();
    const isAdmin = user?.roles?.includes("ROLE_ADMIN");
    const isSeller = user?.roles?.includes("ROLE_SELLER");
    if (sessionChecking) return <div className="p-8 text-center" role="status">Checking your session...</div>;
    if (sessionError) return <div className="p-8 text-center" role="alert">
      <p>Unable to connect to the server. Please try again.</p>
      <button className="mt-3 underline text-blue-700" onClick={() => dispatch(verifyUserSession())}>Retry</button>
    </div>;
    if (publicPage) return user ? <Navigate to={loginDestination(user, location.state?.returnTo)} replace /> : <Outlet />;
    if (guestShopping) return canBrowseShopping(user) ? <Outlet /> :
        <Navigate to={isAdmin ? "/admin" : isSeller ? "/seller/orders" : "/"} replace />;
    if (!user) return <Navigate to="/login" state={{returnTo: location.pathname}} replace />;
    if (customerOnly && !isPlannerCustomer(user))
        return <Navigate to={isAdmin ? "/admin" : isSeller ? "/seller/orders" : "/"} replace />;
    if (adminOnly && !isAdmin) return <Navigate to={isSeller ? "/seller/orders" : "/"} replace />;
    if (sellerOnly && (!isSeller || isAdmin)) return <Navigate to={isAdmin ? "/admin" : "/"} replace />;
    return <Outlet />;
};
export default PrivateRoute;
