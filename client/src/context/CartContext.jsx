import { createContext, useContext, useEffect, useState } from "react";

const CartContext = createContext();

export function CartProvider({ children }) {
  const [cartItems, setCartItems] = useState(() => {
    try {
      const saved = localStorage.getItem("learnsphere-cart");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [appliedCoupon, setAppliedCoupon] = useState(() => {
    return localStorage.getItem("learnsphere-coupon") || "";
  });

  useEffect(() => {
    localStorage.setItem("learnsphere-cart", JSON.stringify(cartItems));
  }, [cartItems]);

  useEffect(() => {
    if (appliedCoupon) {
      localStorage.setItem("learnsphere-coupon", appliedCoupon);
    } else {
      localStorage.removeItem("learnsphere-coupon");
    }
  }, [appliedCoupon]);

  const addToCart = (item) => {
    setCartItems((previous) => {
      const exists = previous.find(
        (product) => Number(product.passId || product.id) === Number(item.passId || item.id)
      );
      if (exists) return previous;
      return [...previous, item];
    });
  };

  const removeFromCart = (id) => {
    setCartItems((previous) =>
      previous.filter((item) => Number(item.id) !== Number(id))
    );
  };

  const clearCart = () => {
    setCartItems([]);
    setAppliedCoupon("");
  };

  const subtotal = cartItems.reduce(
    (sum, item) => sum + Number(item.price),
    0
  );

  return (
    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
        removeFromCart,
        clearCart,
        subtotal,
        appliedCoupon,
        setAppliedCoupon,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
