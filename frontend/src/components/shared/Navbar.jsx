import { Badge } from "@mui/material";
import { useState } from "react";
import { FaShoppingCart, FaSignInAlt, FaStore, FaRegHeart } from "react-icons/fa";
import { IoIosMenu } from "react-icons/io";
import { RxCross2 } from "react-icons/rx";
import { useSelector } from "react-redux";
import { Link, useLocation } from "react-router-dom";
import UserMenu from "../UserMenu";
import { showPlannerEntry, canBrowseShopping } from "../../utils/plannerAccess";

const Navbar = () => {
    const path = useLocation().pathname;
    const [navbarOpen, setNavbarOpen] = useState(false);
    const { cart } = useSelector((state) => state.carts);
    const wishlistCount = useSelector(state => state.wishlist.items.length);
    const { user } = useSelector((state) => state.auth);
    
    return (
        <div className="h-[70px] bg-custom-gradient text-white z-50 flex items-center sticky top-0">
            <div className="lg:px-14 sm:px-8 px-4 w-full flex justify-between">
                <Link to="/" className="flex items-center text-2xl font-bold">
                    <FaStore className="mr-2 text-3xl" />
                    <span className="font-[Poppins]">E-Shop</span>
                </Link>

            <ul className={`flex lg:gap-5 gap-4 lg:items-center  text-slate-800 lg:static absolute left-0 top-[70px] lg:shadow-none shadow-md ${
            navbarOpen ? "h-fit lg:pb-0 pb-5" : "h-0 overflow-hidden"
          }  transition-all duration-100 lg:h-fit lg:bg-none bg-custom-gradient   text-white lg:w-fit w-full lg:flex-row flex-col px-4 lg:px-0`}>
                <li className="font-medium transition-all duration-150">
                   <Link className={`${
                    path === "/" ? "text-white font-semibold" : "text-gray-200"
                   }`}
                    to="/">
                        Home
                   </Link> 
                </li>

                <li className="font-medium transition-all duration-150">
                   <Link className={`${
                    path === "/products" ? "text-white font-semibold" : "text-gray-200"
                   }`}
                    to="/products">
                        Products
                   </Link> 
                </li>


                {showPlannerEntry(user) && (
                    <li className="font-medium transition-all duration-150">
                        <Link onClick={() => setNavbarOpen(false)}
                              className={path === "/budget-planner" ? "text-white font-semibold" : "text-indigo-200"}
                              to="/budget-planner">
                            ✨ AI Planner
                        </Link>
                    </li>
                )}

                <li className="font-medium transition-all duration-150">
                   <Link className={`${
                    path === "/about" ? "text-white font-semibold" : "text-gray-200"
                   }`}
                    to="/about">
                        About
                   </Link> 
                </li>

                <li className="font-medium transition-all duration-150">
                   <Link className={`${
                    path === "/contact" ? "text-white font-semibold" : "text-gray-200"
                   }`}
                    to="/contact">
                        Contact
                   </Link> 
                </li>

                {canBrowseShopping(user) && (
                    <li className="font-medium transition-all duration-150">
                        <Link className={path === "/cart" ? "text-white font-semibold" : "text-gray-200"} to="/cart" aria-label="Shopping cart">
                            <Badge showZero badgeContent={cart?.length || 0} color="primary" overlap="circular"
                                anchorOrigin={{ vertical: "top", horizontal: "right" }}>
                                <FaShoppingCart size={25} />
                            </Badge>
                        </Link>
                    </li>
                )}

                {canBrowseShopping(user) && (
                    <li className="font-medium transition-all duration-150">
                        <Link onClick={() => setNavbarOpen(false)}
                              className={path === "/wishlist" ? "text-white font-semibold" : "text-gray-200"}
                              to="/wishlist" aria-label="Wishlist" title="Wishlist">
                            <Badge badgeContent={wishlistCount} color="secondary" overlap="circular">
                                <FaRegHeart size={24} />
                            </Badge>
                        </Link>
                    </li>
                )}

                {(user && user.id) ? (
                    <li className="font-medium transition-all duration-150">
                        <UserMenu />
                    </li>
                ) : (
                <li className="font-medium transition-all duration-150">
                   <Link className="flex items-center space-x-2 px-4 py-[6px] 
                            bg-linear-to-r from-purple-600 to-red-500 
                            text-white font-semibold rounded-md shadow-lg 
                            hover:from-purple-500 hover:to-red-400 transition 
                            duration-300 ease-in-out transform "
                    to="/login">
                        <FaSignInAlt />
                        <span>Login</span>
                   </Link> 
                </li>
                )}
            </ul>

            <button
                onClick={() => setNavbarOpen(!navbarOpen)}
                className="lg:hidden flex items-center lg:mt-0 mt-2">
                    {navbarOpen ? (
                        <RxCross2 className="text-white text-3xl" />
                    ) : (
                        <IoIosMenu className="text-white text-3xl" />
                    )}
            </button>
            </div>
        </div>
    )
}

export default Navbar;