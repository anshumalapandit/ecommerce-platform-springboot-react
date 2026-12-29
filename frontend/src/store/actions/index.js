import api from "../../api/api"
import appToast from "react-hot-toast";
import { shoppingAction, isShoppingCustomer, loginDestination } from "../../utils/plannerAccess";
import {mergeWishlist, readWishlist, saveWishlist} from "../../utils/shoppingStorage";

const customerCanShop = getState => shoppingAction(getState().auth) === "buy";
const localShoppingAllowed = getState => ["guest", "buy"].includes(shoppingAction(getState().auth));

export const fetchProducts = (queryString, signal) => async (dispatch) => {
    try {
        dispatch({ type: "IS_FETCHING" });
        const { data } = await api.get("/public/products?" + queryString, { signal });
        if (signal?.aborted) return;
        dispatch({
            type: "FETCH_PRODUCTS",
            payload: data.content,
            pageNumber: data.pageNumber,
            pageSize: data.pageSize,
            totalElements: data.totalElements,
            totalPages: data.totalPages,
            lastPage: data.lastPage,
        });
        dispatch({ type: "IS_SUCCESS" });
    } catch (error) {
        if (signal?.aborted) return;
        console.log(error);
        dispatch({ 
            type: "IS_ERROR",
            payload: error?.response?.data?.message || "Failed to fetch products",
         });
    }
};


export const fetchCategories = (queryString = "") => async (dispatch) => {
    try {
        dispatch({ type: "CATEGORY_LOADER" });
        const { data } = await api.get("/public/categories?" + queryString);
        dispatch({
            type: "FETCH_CATEGORIES",
            payload: data.content,
            pageNumber: data.pageNumber,
            pageSize: data.pageSize,
            totalElements: data.totalElements,
            totalPages: data.totalPages,
            lastPage: data.lastPage,
        });
        dispatch({ type: "CATEGORY_SUCCESS" });
    } catch (error) {
        console.log(error);
        dispatch({ 
            type: "IS_ERROR",
            payload: error?.response?.data?.message || "Failed to fetch categories",
         });
    }
};


export const addToCart = (data, qty = 1, toast) => 
    (dispatch, getState) => {
        if (!localShoppingAllowed(getState)) return;
        // Find the product
        const { products } = getState().products;
        const getProduct = products?.find(
            (item) => item.productId === data.productId
        );

        // Check for stocks
        const available = Number(getProduct?.quantity ?? data.quantity);
        const isQuantityExist = available >= qty;

        // If in stock -> add
        if (isQuantityExist) {
            dispatch({ type: "ADD_CART", payload: {...data, quantity: qty, stockQuantity: available}});
            toast.success(`${data?.productName} added to the cart`);
        } else {
            // error
            toast.error("Out of stock");
        }
};


export const increaseCartQuantity =
    (data, toast, currentQuantity, setCurrentQuantity) => (dispatch, getState) => {
        if (!localShoppingAllowed(getState)) return;
        const state = getState();
        const existing = state.carts.cart?.find(item => item.productId === data.productId);
        const product = state.products.products?.find(item => item.productId === data.productId);
        const available = existing?.stockQuantity ?? product?.quantity;
        const newQuantity = Number(existing?.quantity ?? currentQuantity) + 1;
        if (available != null && newQuantity > Number(available)) {
            toast.error("Quantity reached available stock");
            return;
        }
        setCurrentQuantity(newQuantity);
        dispatch({ type: "ADD_CART", payload: { ...data, ...existing, quantity: newQuantity, stockQuantity: available } });
    };

export const decreaseCartQuantity = (data, newQuantity) => (dispatch, getState) => {
    if (!localShoppingAllowed(getState)) return;
    const existing = getState().carts.cart?.find(item => item.productId === data.productId);
    dispatch({ type: "ADD_CART", payload: { ...data, ...existing, quantity: Math.max(1, newQuantity) } });
};

export const removeFromCart =  (data, toast) => (dispatch, getState) => {
    if (!localShoppingAllowed(getState)) return;
    dispatch({type: "REMOVE_CART", payload: data });
    toast.success(`${data.productName} removed from cart`);
}



export const toggleWishlist = (product, toast) => (dispatch, getState) => {
    if (!localShoppingAllowed(getState) || product?.productId == null) return;
    const saved = getState().wishlist.items.some(item => item.productId === product.productId);
    dispatch({type: "WISHLIST_TOGGLE", payload: product});
    toast?.success(saved ? "Removed from wishlist" : "Saved to wishlist");
};

export const authenticateSignInUser 
    = (sendData, toast, reset, navigate, setLoader, returnTo) => async (dispatch, getState) => {
        try {
            setLoader(true);
            const { data } = await api.post("/auth/signin", sendData);
            const previous = getState();
            const customer = isShoppingCustomer(data);
            const fromGuest = previous.auth.user == null;
            const guestCart = customer && fromGuest ? previous.carts.cart : [];
            const wishlistItems = customer ? mergeWishlist(readWishlist(localStorage, data),
                fromGuest ? previous.wishlist.items : []) : [];
            localStorage.removeItem("CHECKOUT_ADDRESS");
            localStorage.removeItem("client-secret");
            const guestPlanner = customer && fromGuest ? previous.budgetPlanner : null;
            dispatch({ type: "LOGIN_USER", payload: data, guestCart, wishlistItems, guestPlanner });
            if (customer && fromGuest) saveWishlist(localStorage, null, []);
            localStorage.setItem("auth", JSON.stringify(data));
            reset();
            toast.success("Login Success");
            navigate(loginDestination(data, returnTo), {replace: true});
        } catch (error) {
            console.log(error);
            toast.error(error?.response?.data?.message || "Internal Server Error");
        } finally {
            setLoader(false);
        }
}


export const registerNewUser 
    = (sendData, toast, reset, navigate, setLoader, returnTo) => async (dispatch) => {
        try {
            setLoader(true);
            const { data } = await api.post("/auth/signup", sendData);
            reset();
            toast.success(data?.message || "User Registered Successfully");
            navigate("/login", {state: {returnTo}});
        } catch (error) {
            console.log(error);
            toast.error(error?.response?.data?.message || error?.response?.data?.password || "Internal Server Error");
        } finally {
            setLoader(false);
        }
};


const clearLocalSession = () => {
    for (const key of ["auth", "cartItems", "cartOwner", "CHECKOUT_ADDRESS", "client-secret"]) localStorage.removeItem(key);
};

export const verifyUserSession = () => async (dispatch, getState) => {
    const user = getState().auth.user;
    if (!user) return;
    dispatch({ type: "SESSION_CHECKING" });
    try {
        const { data } = await api.get("/auth/user");
        if (getState().auth.user !== user) return;
        if (!data?.id || data.id !== user.id) {
            clearLocalSession();
            dispatch({ type: "LOG_OUT", guestWishlist: readWishlist(localStorage, null) });
            return;
        }
        if (!isShoppingCustomer(data)) {
            for (const key of ["cartItems", "cartOwner", "CHECKOUT_ADDRESS", "client-secret"]) localStorage.removeItem(key);
        }
        localStorage.setItem("auth", JSON.stringify(data));
        dispatch({ type: "SESSION_VERIFIED", payload: data });
    } catch (error) {
        if (getState().auth.user !== user) return;
        if ([401, 403].includes(error?.response?.status)) {
            clearLocalSession();
            dispatch({ type: "LOG_OUT", guestWishlist: readWishlist(localStorage, null) });
        } else {
            dispatch({ type: "SESSION_CHECK_ERROR" });
        }
    }
};

export const logOutUser = (navigate) => async (dispatch) => {
    try {
        await api.post("/auth/signout");
        dispatch({ type: "LOG_OUT", guestWishlist: readWishlist(localStorage, null) });
        clearLocalSession();
        navigate("/login", { replace: true });
    } catch (error) {
        appToast.error("Couldn't sign out securely. Please try again.");
    }
};

export const addUpdateUserAddress =
     (sendData, toast, addressId, setOpenAddressModal) => async (dispatch, getState) => {
    /*
    const { user } = getState().auth;
    await api.post(`/addresses`, sendData, {
          headers: { Authorization: "Bearer " + user.jwtToken },
        });
    */
    dispatch({ type:"BUTTON_LOADER" });
    try {
        if (!addressId) {
            const { data } = await api.post("/addresses", sendData);
        } else {
            await api.put(`/addresses/${addressId}`, sendData);
        }
        dispatch(getUserAddresses());
        toast.success("Address saved successfully");
        dispatch({ type:"IS_SUCCESS" });
    } catch (error) {
        console.log(error);
        toast.error(error?.response?.data?.message || "Internal Server Error");
        dispatch({ type:"IS_ERROR", payload: null });
    } finally {
        setOpenAddressModal(false);
    }
};


export const deleteUserAddress = 
    (toast, addressId, setOpenDeleteModal) => async (dispatch, getState) => {
    try {
        dispatch({ type: "BUTTON_LOADER" });
        await api.delete(`/addresses/${addressId}`);
        dispatch({ type: "IS_SUCCESS" });
        dispatch(getUserAddresses());
        dispatch(clearCheckoutAddress());
        toast.success("Address deleted successfully");
    } catch (error) {
        console.log(error);
        dispatch({ 
            type: "IS_ERROR",
            payload: error?.response?.data?.message || "Some Error Occured",
         });
    } finally {
        setOpenDeleteModal(false);
    }
};

export const clearCheckoutAddress = () => {
    return {
        type: "REMOVE_CHECKOUT_ADDRESS",
    }
};

export const getUserAddresses = () => async (dispatch, getState) => {
    if (!customerCanShop(getState)) return;
    const user = getState().auth.user;
    try {
        dispatch({ type: "IS_FETCHING" });
        const { data } = await api.get("/users/addresses");
        if (getState().auth.user !== user) return;
        dispatch({type: "USER_ADDRESS", payload: data});
        dispatch({ type: "IS_SUCCESS" });
    } catch (error) {
        console.log(error);
        dispatch({ 
            type: "IS_ERROR",
            payload: error?.response?.data?.message || "Failed to fetch user addresses",
         });
    }
};

export const selectUserCheckoutAddress = (address) => {
    localStorage.setItem("CHECKOUT_ADDRESS", JSON.stringify(address));
    
    return {
        type: "SELECT_CHECKOUT_ADDRESS",
        payload: address,
    }
};


export const addPaymentMethod = (method) => {
    return {
        type: "ADD_PAYMENT_METHOD",
        payload: method,
    }
};


export const createUserCart = (sendCartItems) => async (dispatch, getState) => {
    if (!customerCanShop(getState)) return;
    const user = getState().auth.user;
    try {
        dispatch({ type: "IS_FETCHING" });
        await api.post('/cart/create', sendCartItems);
        if (getState().auth.user !== user) return;
        await dispatch(getUserCart());
    } catch (error) {
        console.log(error);
        dispatch({ 
            type: "IS_ERROR",
            payload: error?.response?.data?.message || "Failed to create cart items",
         });
    }
};


export const getUserCart = () => async (dispatch, getState) => {
    if (!customerCanShop(getState)) return;
    const user = getState().auth.user;
    try {
        dispatch({ type: "IS_FETCHING" });
        const { data } = await api.get('/carts/users/cart');
        if (getState().auth.user !== user) return;
        
        dispatch({
            type: "GET_USER_CART_PRODUCTS",
            payload: data.products,
            totalPrice: data.totalPrice,
            cartId: data.cartId
        })
        dispatch({ type: "IS_SUCCESS" });
    } catch (error) {
        console.log(error);
        dispatch({ 
            type: "IS_ERROR",
            payload: error?.response?.data?.message || "Failed to fetch cart items",
         });
    }
};


export const createStripePaymentSecret = (sendData) => async (dispatch, getState) => {
    if (!customerCanShop(getState)) return;
    const user = getState().auth.user;
    try {
        dispatch({ type: "IS_FETCHING" });
        const { data } = await api.post("/order/stripe-client-secret", sendData);
        if (getState().auth.user !== user) return;
        dispatch({ type: "CLIENT_SECRET", payload: data });
        dispatch({ type: "IS_SUCCESS" });
    } catch (error) {
        if (getState().auth.user === user) dispatch({ type: "IS_ERROR", payload: error?.response?.data?.message || "Could not start payment. Please try again." });
    }
};

export const stripePaymentConfirmation = (sendData) => async (dispatch, getState) => {
    if (!customerCanShop(getState)) throw new Error("Sign in as a customer to place an order.");
    const user = getState().auth.user;
    const response = await api.post("/order/users/payments/online", sendData);
    if (!response.data?.orderId) throw new Error("Order could not be confirmed");
    if (getState().auth.user === user) {
        for (const key of ["CHECKOUT_ADDRESS", "cartItems", "cartOwner", "client-secret"]) localStorage.removeItem(key);
        dispatch({ type: "REMOVE_CLIENT_SECRET_ADDRESS" });
        dispatch({ type: "CLEAR_CART" });
    }
    return response.data;
};

export const analyticsAction = () => async (dispatch, getState) => {
        try {
            dispatch({ type: "IS_FETCHING"});
            const { data } = await api.get('/admin/app/analytics');
            dispatch({
                type: "FETCH_ANALYTICS",
                payload: data,
            })
            dispatch({ type: "IS_SUCCESS"});
        } catch (error) {
            dispatch({ 
                type: "IS_ERROR",
                payload: error?.response?.data?.message || "Failed to fetch analytics data",
            });
        }
};

export const getOrdersForDashboard = (queryString = "", isAdmin) => async (dispatch, getState) => {
    const user = getState().auth.user;
    if (!user?.roles?.some(role => role === "ROLE_ADMIN" || role === "ROLE_SELLER")) return;
    const endpoint = isAdmin ? "/admin/orders" : "/seller/orders";
    const requestId = Date.now() + "-" + Math.random();
    dispatch({ type: "ORDERS_LOADING", requestId });
    try {
        const { data } = await api.get(endpoint + "?" + queryString);
        if (getState().auth.user !== user) return;
        dispatch({ type: "GET_ADMIN_ORDERS", payload: data.content, pagination: data, requestId });
    } catch (error) {
        if (getState().auth.user !== user) return;
        dispatch({ type: "ORDERS_ERROR", payload: error?.response?.data?.message || "Failed to fetch orders", requestId });
    }
};

export const updateOrderStatusFromDashboard =
    (orderId, orderStatus, toast, setLoader, isAdmin, queryString, setOpen) => async (dispatch) => {
    try {
        setLoader(true);
        const endpoint = isAdmin ? "/admin/orders/" : "/seller/orders/";
        await api.put(endpoint + orderId + "/status", { status: orderStatus });
        toast.success("Order updated successfully");
        await dispatch(getOrdersForDashboard(queryString, isAdmin));
        setOpen(false);
    } catch (error) {
        toast.error(error?.response?.data?.message || "Could not update order status");
    } finally {
        setLoader(false);
    }
};

export const dashboardProductsAction = (queryString = "", isAdmin) => async (dispatch, getState) => {
    const user = getState().auth.user;
    if (!user?.roles?.some(role => role === "ROLE_ADMIN" || role === "ROLE_SELLER")) return;
    isAdmin = user.roles.includes("ROLE_ADMIN");
    try {
        dispatch({ type: "IS_FETCHING" });
        const endpoint = isAdmin ? "/admin/products" : "/seller/products";
        const { data } = await api.get(endpoint + "?" + queryString);
        if (getState().auth.user !== user) return;
        dispatch({
            type: "FETCH_PRODUCTS",
            payload: data.content,
            pageNumber: data.pageNumber,
            pageSize: data.pageSize,
            totalElements: data.totalElements,
            totalPages: data.totalPages,
            lastPage: data.lastPage,
        });
        dispatch({ type: "IS_SUCCESS" });
    } catch (error) {
        console.log(error);
        dispatch({ 
            type: "IS_ERROR",
            payload: error?.response?.data?.message || "Failed to fetch dashboard products",
         });
    }
};


export const updateProductFromDashboard =
    (sendData, toast, reset, setLoader, setOpen, isAdmin) => async (dispatch) => {
    setLoader(true);
    try {
        const endpoint = isAdmin ? "/admin/products/" : "/seller/products/";
        await api.put(endpoint + sendData.id, sendData);
        toast.success("Product updated");
        reset();
        setOpen(false);
        await dispatch(dashboardProductsAction("", isAdmin));
    } catch (error) {
        toast.error(error?.response?.data?.message || "Product update failed");
    } finally { setLoader(false); }
};

export const addNewProductFromDashboard =
    (sendData, toast, reset, setLoader, setOpen, isAdmin, imageFile) => async (dispatch) => {
    setLoader(true);
    try {
        const endpoint = isAdmin ? "/admin/categories/" : "/seller/categories/";
        const { data } = await api.post(endpoint + sendData.categoryId + "/product", sendData);
        if (imageFile) {
            try {
                const imageData = new FormData();
                imageData.append("image", imageFile);
                const productEndpoint = isAdmin ? "/admin/products/" : "/seller/products/";
                await api.put(productEndpoint + data.productId + "/image", imageData);
                toast.success("Product and image saved");
            } catch (error) {
                toast.error("Product saved. Image upload failed; use the product's Upload Image action to retry.");
            }
        } else {
            toast.success("Product created successfully");
        }
        reset();
        setOpen(false);
        await dispatch(dashboardProductsAction("", isAdmin));
    } catch (error) {
        toast.error(error?.response?.data?.message || "Product creation failed");
    } finally { setLoader(false); }
};

export const deleteProduct =
    (setLoader, productId, toast, setOpenDeleteModal, isAdmin) => async (dispatch) => {
    setLoader(true);
    try {
        const endpoint = isAdmin ? "/admin/products/" : "/seller/products/";
        await api.delete(endpoint + productId);
        toast.success("Product deleted successfully");
        setOpenDeleteModal(false);
        await dispatch(dashboardProductsAction("", isAdmin));
    } catch (error) {
        toast.error(error?.response?.data?.message || "Product deletion failed");
    } finally { setLoader(false); }
};

export const updateProductImageFromDashboard =
    (formData, productId, toast, setLoader, setOpen, isAdmin) => async (dispatch) => {
    setLoader(true);
    try {
        const endpoint = isAdmin ? "/admin/products/" : "/seller/products/";
        await api.put(endpoint + productId + "/image", formData);
        toast.success("Image upload successful");
        setOpen(false);
        await dispatch(dashboardProductsAction("", isAdmin));
    } catch (error) {
        toast.error(error?.response?.data?.message || "Product image upload failed");
    } finally { setLoader(false); }
};

export const getAllCategoriesDashboard = (queryString) => async (dispatch) => {
  dispatch({ type: "CATEGORY_LOADER" });
  try {
    const { data } = await api.get(`/public/categories?${queryString}`);
    dispatch({
      type: "FETCH_CATEGORIES",
      payload: data["content"],
      pageNumber: data["pageNumber"],
      pageSize: data["pageSize"],
      totalElements: data["totalElements"],
      totalPages: data["totalPages"],
      lastPage: data["lastPage"],
    });

    dispatch({ type: "CATEGORY_SUCCESS" });
  } catch (err) {
    console.log(err);

    dispatch({
      type: "IS_ERROR",
      payload: err?.response?.data?.message || "Failed to fetch categories",
    });
  }
};

export const createCategoryDashboardAction =
  (sendData, setOpen, reset, toast) => async (dispatch, getState) => {
    try {
      dispatch({ type: "CATEGORY_LOADER" });
      await api.post("/admin/categories", sendData);
      dispatch({ type: "CATEGORY_SUCCESS" });
      reset();
      toast.success("Category Created Successful");
      setOpen(false);
      await dispatch(getAllCategoriesDashboard());
    } catch (err) {
      console.log(err);
      toast.error(
        err?.response?.data?.categoryName || "Failed to create new category"
      );

      dispatch({
        type: "IS_ERROR",
        payload: err?.response?.data?.message || "Internal Server Error",
      });
    }
  };

export const updateCategoryDashboardAction =
  (sendData, setOpen, categoryID, reset, toast) =>
  async (dispatch, getState) => {
    try {
      dispatch({ type: "CATEGORY_LOADER" });

      await api.put(`/admin/categories/${categoryID}`, sendData);

      dispatch({ type: "CATEGORY_SUCCESS" });

      reset();
      toast.success("Category Update Successful");
      setOpen(false);
      await dispatch(getAllCategoriesDashboard());
    } catch (err) {
      console.log(err);
      toast.error(
        err?.response?.data?.categoryName || "Failed to update category"
      );

      dispatch({
        type: "IS_ERROR",
        payload: err?.response?.data?.message || "Internal Server Error",
      });
    }
  };

export const deleteCategoryDashboardAction =
  (setOpen, categoryID, toast) => async (dispatch, getState) => {
    try {
      dispatch({ type: "CATEGORY_LOADER" });

      await api.delete(`/admin/categories/${categoryID}`);

      dispatch({ type: "CATEGORY_SUCCESS" });

      toast.success("Category Delete Successful");
      setOpen(false);
      await dispatch(getAllCategoriesDashboard());
    } catch (err) {
      console.log(err);
      toast.error(err?.response?.data?.message || "Failed to delete category");
      dispatch({
        type: "IS_ERROR",
        payload: err?.response?.data?.message || "Internal Server Error",
      });
    }
  };


  export const getAllSellersDashboard =
  (queryString) => async (dispatch, getState) => {
    const { user } = getState().auth;
    try {
      dispatch({ type: "IS_FETCHING" });
      const { data } = await api.get(`/auth/sellers?${queryString}`);
      dispatch({
        type: "GET_SELLERS",
        payload: data["content"],
        pageNumber: data["pageNumber"],
        pageSize: data["pageSize"],
        totalElements: data["totalElements"],
        totalPages: data["totalPages"],
        lastPage: data["lastPage"],
      });

      dispatch({ type: "IS_SUCCESS" });
    } catch (err) {
      console.log(err);
      dispatch({
        type: "IS_ERROR",
        payload: err?.response?.data?.message || "Failed to fetch sellers data",
      });
    }
  };

export const addNewDashboardSeller =
  (sendData, toast, reset, setOpen, setLoader) => async (dispatch) => {
    try {
      setLoader(true);
      await api.post("/auth/signup", sendData);
      reset();
      toast.success("Seller registered successfully!");

      await dispatch(getAllSellersDashboard());
    } catch (err) {
      console.log(err);
      toast.error(
        err?.response?.data?.message ||
          err?.response?.data?.password ||
          "Internal Server Error"
      );
    } finally {
      setLoader(false);
      setOpen(false);
    }
  };