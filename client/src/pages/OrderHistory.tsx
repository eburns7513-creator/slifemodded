import { useQuery } from "@tanstack/react-query";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";
import { Package, Calendar, DollarSign, BookOpen } from "lucide-react";
import type { Order, OrderItem, Book } from "@/../../shared/schema";

type OrderWithItems = Order & { items?: (OrderItem & { book?: Book })[] };

export default function OrderHistory() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  const { data: orders, isLoading } = useQuery<OrderWithItems[]>({
    queryKey: ["/api/orders"],
    enabled: !!user,
  });

  if (!user) {
    setLocation("/login");
    return null;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <TopBar />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">Loading your orders...</div>
        </div>
      </div>
    );
  }

  const sortedOrders = [...(orders || [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar />
      
      <div className="flex-1 p-6 max-w-4xl mx-auto w-full">
        <div className="flex justify-between items-center mb-6">
          <h1 className="font-heading text-3xl font-bold" data-testid="text-order-history-title">
            My Orders
          </h1>
          <Button 
            variant="outline" 
            onClick={() => setLocation("/")}
            data-testid="button-back-home"
          >
            Back to Home
          </Button>
        </div>

        {!orders || orders.length === 0 ? (
          <Card className="p-8 text-center">
            <Package className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
            <h2 className="font-heading text-xl font-semibold mb-2" data-testid="text-no-orders">
              No orders yet
            </h2>
            <p className="text-muted-foreground mb-6">
              Start browsing our collection to make your first purchase!
            </p>
            <Button onClick={() => setLocation("/")} data-testid="button-browse">
              Browse Books
            </Button>
          </Card>
        ) : (
          <div className="space-y-4">
            {sortedOrders.map((order) => (
              <Card key={order.id} data-testid={`card-order-${order.id}`}>
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex-1">
                      <CardTitle className="text-lg mb-1" data-testid={`text-order-id-${order.id}`}>
                        Order #{order.id.slice(0, 8)}
                      </CardTitle>
                      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          <span data-testid={`text-order-date-${order.id}`}>
                            {new Date(order.createdAt).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric'
                            })}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <DollarSign className="w-4 h-4" />
                          <span data-testid={`text-order-amount-${order.id}`}>
                            ${order.totalAmount}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className={`px-3 py-1 rounded-full text-sm font-medium ${
                      order.status === 'completed' 
                        ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                        : order.status === 'pending'
                        ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                        : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                    }`} data-testid={`badge-status-${order.id}`}>
                      {order.status}
                    </div>
                  </div>
                </CardHeader>
                {order.items && order.items.length > 0 && (
                  <CardContent className="pt-0">
                    <div className="border-t pt-4">
                      <h3 className="text-sm font-semibold mb-3" data-testid={`text-books-header-${order.id}`}>Books in this order:</h3>
                      <div className="space-y-2">
                        {order.items.map((item) => (
                          <div 
                            key={item.id} 
                            className="flex items-center justify-between gap-4 p-2 rounded hover-elevate"
                            data-testid={`item-book-${item.id}`}
                          >
                            <div className="flex items-center gap-3 flex-1">
                              <div className="w-12 h-16 rounded bg-gradient-to-br from-amber-800 to-amber-900 flex items-center justify-center overflow-hidden flex-shrink-0">
                                {item.book?.coverImages && item.book.coverImages.length > 0 ? (
                                  <img
                                    src={item.book.coverImages[0].url}
                                    alt={item.book.title}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <BookOpen className="w-6 h-6 text-amber-100" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <button
                                  onClick={() => item.book && setLocation(`/?book=${item.book.id}`)}
                                  className="text-left hover:underline font-medium text-sm"
                                  data-testid={`link-book-${item.id}`}
                                >
                                  {item.book?.title || 'Unknown Book'}
                                </button>
                                <div className="text-xs text-muted-foreground">
                                  Quantity: {item.quantity}
                                </div>
                              </div>
                            </div>
                            <div className="text-sm font-medium" data-testid={`text-book-price-${item.id}`}>
                              ${item.price}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
