import { useQuery } from "@tanstack/react-query";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";
import { CheckCircle2 } from "lucide-react";

export default function PurchaseComplete() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const searchParams = new URLSearchParams(window.location.search);
  const orderId = searchParams.get("orderId");

  const { data: order, isLoading } = useQuery<any>({
    queryKey: ["/api/orders", orderId],
    queryFn: async () => {
      const res = await fetch(`/api/orders/${orderId}`);
      if (!res.ok) throw new Error('Order not found');
      return res.json();
    },
    enabled: !!user && !!orderId,
  });

  if (!user) {
    setLocation("/login");
    return null;
  }

  if (!orderId) {
    setLocation("/");
    return null;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <TopBar />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">Loading order details...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar />
      
      <div className="flex-1 p-6 max-w-2xl mx-auto w-full">
        <Card className="p-8 text-center">
          <div className="flex justify-center mb-6">
            <CheckCircle2 className="w-20 h-20 text-green-500" data-testid="icon-success" />
          </div>
          
          <h1 className="font-heading text-3xl font-bold mb-4" data-testid="text-success-title">
            Purchase Complete!
          </h1>
          
          <p className="text-muted-foreground mb-6" data-testid="text-success-message">
            Thank you for your purchase. Your order has been successfully processed.
          </p>

          {order && (
            <div className="bg-muted p-4 rounded-lg mb-6">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Order ID:</span>
                  <span className="font-medium" data-testid="text-order-id">{order.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Amount:</span>
                  <span className="font-medium" data-testid="text-order-total">${order.totalAmount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status:</span>
                  <span className="font-medium capitalize" data-testid="text-order-status">{order.status}</span>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <Button 
              className="w-full" 
              onClick={() => setLocation("/")}
              data-testid="button-browse-books"
            >
              Browse More Books
            </Button>
            <Button 
              variant="outline" 
              className="w-full" 
              onClick={() => setLocation("/orders")}
              data-testid="button-view-orders"
            >
              View My Orders
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
