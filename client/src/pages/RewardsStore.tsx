import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { ShoppingCart, Star, Package } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface RewardItem {
  id: string;
  itemName: string;
  imageUrl: string;
  pointsCost: number;
  parentUserId: string;
  childUserId: string;
  createdAt: string;
}

interface PurchaseHistoryItem {
  id: string;
  itemId: string;
  purchasedAt: string;
  item?: RewardItem;
}

export default function RewardsStore() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [selectedItem, setSelectedItem] = useState<RewardItem | null>(null);
  const [showPurchaseDialog, setShowPurchaseDialog] = useState(false);

  const { data: rewardItems = [], isLoading: itemsLoading } = useQuery<RewardItem[]>({
    queryKey: ["/api/rewards/items"],
    enabled: !!user,
  });

  const { data: userPoints } = useQuery<{ totalPoints: number }>({
    queryKey: ["/api/user/points"],
    enabled: !!user && !user?.isAdmin && user?.userType !== "Family/Team Account",
  });

  const { data: purchaseHistory = [] } = useQuery<PurchaseHistoryItem[]>({
    queryKey: ["/api/rewards/history"],
    enabled: !!user,
  });

  const purchaseMutation = useMutation({
    mutationFn: async (itemId: string) => {
      return apiRequest("POST", "/api/rewards/purchase", { itemId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/points"] });
      queryClient.invalidateQueries({ queryKey: ["/api/rewards/history"] });
      toast({
        title: "Success!",
        description: "Reward item purchased successfully!",
      });
      setShowPurchaseDialog(false);
      setSelectedItem(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to purchase item",
        variant: "destructive",
      });
    },
  });

  const handlePurchase = (item: RewardItem) => {
    setSelectedItem(item);
    setShowPurchaseDialog(true);
  };

  const confirmPurchase = () => {
    if (selectedItem) {
      purchaseMutation.mutate(selectedItem.id);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Please log in to view the rewards store.</p>
      </div>
    );
  }

  if (user.isAdmin || user.userType === "Family/Team Account") {
    return (
      <div className="min-h-screen bg-background">
        <TopBar />
        <div className="max-w-7xl mx-auto px-6 py-8">
          <Card>
            <CardHeader>
              <CardTitle>Rewards Store Access</CardTitle>
              <CardDescription>
                The rewards store is only available for child accounts. 
                Parent accounts can manage reward items in the Family Management section.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>
    );
  }

  const currentPoints = userPoints?.totalPoints || 0;
  
  // Group purchases by item ID and count quantities
  const purchaseCountByItem = purchaseHistory.reduce((acc, purchase) => {
    acc[purchase.itemId] = (acc[purchase.itemId] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Get unique items from purchase history
  const ownedItems = Array.from(
    new Map(
      purchaseHistory
        .filter((p) => p.item)
        .map((p) => [p.itemId, p.item])
    ).values()
  );

  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold" data-testid="text-rewards-store-title">
            Rewards Store
          </h1>
          <Button
            variant="outline"
            onClick={() => setLocation("/")}
            data-testid="button-back-home"
          >
            Back to Home
          </Button>
        </div>

        {/* Points Display */}
        <Card className="mb-8">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Star className="w-6 h-6 text-yellow-500" />
                  Your Points
                </CardTitle>
                <CardDescription>Earn more points by completing book quizzes!</CardDescription>
              </div>
              <div className="text-4xl font-bold text-primary" data-testid="text-total-points">
                {currentPoints}
              </div>
            </div>
          </CardHeader>
        </Card>

        {/* Available Items */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold mb-4">Available Rewards</h2>
          
          {itemsLoading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary mx-auto mb-4" />
              <p className="text-muted-foreground">Loading rewards...</p>
            </div>
          ) : rewardItems.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Package className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">No rewards available yet.</p>
                <p className="text-sm text-muted-foreground mt-2">
                  Ask your parent to add rewards to the store!
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {rewardItems.map((item) => {
                const canAfford = currentPoints >= item.pointsCost;

                return (
                  <Card key={item.id} className="overflow-hidden">
                    <div className="aspect-square relative bg-muted">
                      <img
                        src={item.imageUrl}
                        alt={item.itemName}
                        className="w-full h-full object-cover"
                        data-testid={`img-reward-${item.id}`}
                      />
                    </div>
                    <CardHeader>
                      <CardTitle className="text-lg" data-testid={`text-item-name-${item.id}`}>
                        {item.itemName}
                      </CardTitle>
                      <CardDescription className="flex items-center gap-1">
                        <Star className="w-4 h-4 text-yellow-500" />
                        <span data-testid={`text-points-cost-${item.id}`}>
                          {item.pointsCost} points
                        </span>
                      </CardDescription>
                    </CardHeader>
                    <CardFooter>
                      <Button
                        onClick={() => handlePurchase(item)}
                        disabled={!canAfford}
                        className="w-full"
                        data-testid={`button-purchase-${item.id}`}
                      >
                        <ShoppingCart className="w-4 h-4 mr-2" />
                        {canAfford ? "Purchase" : "Not Enough Points"}
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Your Rewards */}
        {ownedItems.length > 0 && (
          <div>
            <h2 className="text-2xl font-bold mb-4">Your Rewards</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {ownedItems.map((item) => {
                if (!item) return null;
                const count = purchaseCountByItem[item.id];

                return (
                  <Card key={item.id} className="overflow-hidden">
                    <div className="aspect-square relative bg-muted">
                      <img
                        src={item.imageUrl}
                        alt={item.itemName}
                        className="w-full h-full object-cover"
                        data-testid={`img-owned-${item.id}`}
                      />
                      <div className="absolute top-2 right-2 bg-primary text-primary-foreground px-3 py-1 rounded-full text-sm font-semibold">
                        Owned: {count}
                      </div>
                    </div>
                    <CardHeader>
                      <CardTitle className="text-lg" data-testid={`text-owned-name-${item.id}`}>
                        {item.itemName}
                      </CardTitle>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Purchase Confirmation Dialog */}
      <Dialog open={showPurchaseDialog} onOpenChange={setShowPurchaseDialog}>
        <DialogContent className="max-w-sm max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Confirm Purchase</DialogTitle>
            <DialogDescription>
              Are you sure you want to purchase this reward?
            </DialogDescription>
          </DialogHeader>
          
          {selectedItem && (
            <div className="py-4">
              <div className="w-40 h-40 relative bg-muted rounded-lg overflow-hidden mx-auto mb-4">
                <img
                  src={selectedItem.imageUrl}
                  alt={selectedItem.itemName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="space-y-2">
                <h3 className="font-semibold text-lg">{selectedItem.itemName}</h3>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Star className="w-4 h-4 text-yellow-500" />
                  <span>{selectedItem.pointsCost} points</span>
                </div>
                <div className="pt-2 border-t">
                  <div className="flex justify-between">
                    <span>Your current points:</span>
                    <span className="font-semibold">{currentPoints}</span>
                  </div>
                  <div className="flex justify-between text-primary">
                    <span>Points after purchase:</span>
                    <span className="font-semibold">{currentPoints - selectedItem.pointsCost}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowPurchaseDialog(false)}
              disabled={purchaseMutation.isPending}
              data-testid="button-cancel-purchase"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmPurchase}
              disabled={purchaseMutation.isPending}
              data-testid="button-confirm-purchase"
            >
              {purchaseMutation.isPending ? "Processing..." : "Confirm Purchase"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
