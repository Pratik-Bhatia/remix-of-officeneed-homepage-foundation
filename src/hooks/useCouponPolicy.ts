import { useEffect } from "react";
import { areCouponsBlocked, useB2BStore } from "@/stores/b2bStore";
import { useCartStore } from "@/stores/cartStore";
import { useCouponStore } from "@/stores/couponStore";

/**
 * Coupons are B2C-only. Once the shopper is identified as an approved
 * business account shopping in Business mode (areCouponsBlocked), any code
 * picked or applied earlier -- as a guest, or before the account resolved --
 * is dropped: the product-page selection is cleared and every code is
 * removed from the cart. Mounted once in the root layout.
 */
export function useCouponPolicy() {
  const blocked = useB2BStore((s) => areCouponsBlocked(s));
  const hasCodes = useCartStore((s) => s.discountCodes.length > 0);
  useEffect(() => {
    if (!blocked) return;
    const coupons = useCouponStore.getState();
    if (coupons.selectedCode) coupons.clear();
    if (hasCodes) void useCartStore.getState().removeAllDiscountCodes();
  }, [blocked, hasCodes]);
}
