import { useQuery, useMutation } from "@tanstack/react-query";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Trash2, Plus, Minus, AlertCircle } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function Cart() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: cartItems = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/cart"],
    enabled: !!user,
  });

  const { data: parentPurchasesSettings } = useQuery<{ purchasesEnabled: boolean }>({
    queryKey: ["/api/family/purchases-settings"],
    enabled: !!user && !!user.parentUserId && user.userType !== "Family/Team Account",
  });

  const updateQuantityMutation = useMutation({
    mutationFn: async ({ id, quantity }: { id: string; quantity: number }) => {
      if (quantity <= 0) {
        return apiRequest("DELETE", `/api/cart/${id}`);
      }
      return apiRequest("PATCH", `/api/cart/${id}`, { quantity });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cart"] });
    },
  });

  const removeItemMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/cart/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cart"] });
      toast({ title: "Item removed from cart" });
    },
  });

  const clearCartMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("DELETE", "/api/cart");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cart"] });
      toast({ title: "Cart cleared" });
    },
  });

  if (!user) {
    setLocation("/login");
    return null;
  }

  const totalAmount = cartItems.reduce((sum, item) => {
    const price = parseFloat(item.book?.price || "0");
    return sum + (price * item.quantity);
  }, 0);

  // Check if purchases are enabled for this user
  // For child accounts, check parent's setting; for parent accounts, check their own setting
  let purchasesEnabled = true;
  if (user.parentUserId && user.userType !== "Family/Team Account") {
    // This is a child account - check parent's purchases setting
    purchasesEnabled = parentPurchasesSettings?.purchasesEnabled !== false;
  } else if (user.userType === "Family/Team Account") {
    // This is a parent account - check their own purchases setting
    purchasesEnabled = user.purchasesEnabled !== false;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar />
      
      <div className="flex-1 p-6 max-w-6xl mx-auto w-full">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-heading text-3xl font-bold" data-testid="text-cart-title">Shopping Cart</h1>
          <div className="flex items-center gap-2">
            {cartItems.length > 0 && (
              <Button
                variant="outline"
                onClick={() => clearCartMutation.mutate()}
                disabled={clearCartMutation.isPending}
                data-testid="button-clear-cart"
              >
                Clear Cart
              </Button>
            )}
            <Button 
              variant="outline" 
              onClick={() => setLocation("/")}
              data-testid="button-back-home"
            >
              Back to Home
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-12">Loading cart...</div>
        ) : cartItems.length === 0 ? (
          <Card className="p-12 text-center">
            <p className="text-muted-foreground mb-4">Your cart is empty</p>
            <Button onClick={() => setLocation("/")} data-testid="button-continue-shopping">
              Continue Shopping
            </Button>
          </Card>
        ) : (
          <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-4">
              {cartItems.map((item) => (
                <Card key={item.id} className="p-4" data-testid={`cart-item-${item.id}`}>
                  <div className="flex gap-4">
                    {item.book?.coverImages?.[0]?.url && (
                      <img
                        src={item.book.coverImages[0].url}
                        alt={item.book.title}
                        className="w-24 h-32 object-cover rounded"
                      />
                    )}
                    <div className="flex-1">
                      <h3 className="font-medium text-lg mb-2">{item.book?.title || "Unknown Book"}</h3>
                      <p className="text-sm text-muted-foreground mb-3">${item.book?.price || "0.00"}</p>
                      
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          <Button
                            size="icon"
                            variant="outline"
                            onClick={() => updateQuantityMutation.mutate({ id: item.id, quantity: item.quantity - 1 })}
                            disabled={updateQuantityMutation.isPending}
                            data-testid={`button-decrease-quantity-${item.id}`}
                          >
                            <Minus className="w-4 h-4" />
                          </Button>
                          <span className="w-8 text-center" data-testid={`text-quantity-${item.id}`}>{item.quantity}</span>
                          <Button
                            size="icon"
                            variant="outline"
                            onClick={() => updateQuantityMutation.mutate({ id: item.id, quantity: item.quantity + 1 })}
                            disabled={updateQuantityMutation.isPending}
                            data-testid={`button-increase-quantity-${item.id}`}
                          >
                            <Plus className="w-4 h-4" />
                          </Button>
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => removeItemMutation.mutate(item.id)}
                          disabled={removeItemMutation.isPending}
                          data-testid={`button-remove-item-${item.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            <div className="md:col-span-1">
              <Card className="p-6 sticky top-6">
                <h2 className="font-heading text-xl mb-4">Order Summary</h2>
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span>Items ({cartItems.length})</span>
                    <span data-testid="text-cart-total">${totalAmount.toFixed(2)}</span>
                  </div>
                  <div className="border-t pt-3 flex justify-between font-medium">
                    <span>Total</span>
                    <span data-testid="text-cart-total-amount">${totalAmount.toFixed(2)}</span>
                  </div>
                  {!purchasesEnabled && (
                    <div className="bg-destructive/10 border border-destructive/20 rounded-md p-3 flex gap-2">
                      <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
                      <p className="text-sm text-destructive">
                        Purchases are currently disabled by your parent account.
                      </p>
                    </div>
                  )}
                  <Button 
                    className="w-full mt-4" 
                    onClick={() => setLocation("/checkout")}
                    disabled={!purchasesEnabled}
                    data-testid="button-checkout"
                  >
                    {purchasesEnabled ? "Proceed to Checkout" : "Purchases Disabled"}
                  </Button>
                  <Button variant="outline" className="w-full" onClick={() => setLocation("/")} data-testid="button-continue-shopping-summary">
                    Continue Shopping
                  </Button>
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
