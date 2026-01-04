import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { ShoppingCart, Star, Package, Check, Timer } from "lucide-react";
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
  rewardType: string;
  screenTimeMinutes: number | null;
  createdAt: string;
}

interface PurchaseHistoryItem {
  id: string;
  itemId: string;
  purchasedAt: string;
  item?: RewardItem;
}

interface RedemptionItem {
  id: string;
  rewardPurchaseId: string;
  itemId: string;
  redeemedAt: string;
  item?: RewardItem;
}

export default function RewardsStore() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [selectedItem, setSelectedItem] = useState<RewardItem | null>(null);
  const [showPurchaseDialog, setShowPurchaseDialog] = useState(false);
  const [selectedRedemption, setSelectedRedemption] = useState<PurchaseHistoryItem | null>(null);
  const [showRedemptionDialog, setShowRedemptionDialog] = useState(false);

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

  const { data: redemptions = [] } = useQuery<RedemptionItem[]>({
    queryKey: ["/api/rewards/redemptions"],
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

  const redemptionMutation = useMutation({
    mutationFn: async (purchaseId: string) => {
      return apiRequest("POST", "/api/rewards/redeem", { purchaseId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rewards/history"] });
      queryClient.invalidateQueries({ queryKey: ["/api/rewards/redemptions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/unread-count"] });
      toast({
        title: "Success!",
        description: "Reward item redeemed successfully! Your parent has been notified.",
      });
      setShowRedemptionDialog(false);
      setSelectedRedemption(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to redeem reward",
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

  const handleRedeem = (purchase: PurchaseHistoryItem) => {
    setSelectedRedemption(purchase);
    setShowRedemptionDialog(true);
  };

  const confirmRedemption = () => {
    if (selectedRedemption) {
      redemptionMutation.mutate(selectedRedemption.id);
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

  // Get redeemed purchase IDs for marking items as redeemed
  const redeemedPurchaseIds = new Set(redemptions.map(r => r.rewardPurchaseId));
  
  // Create a map of purchase ID to redemption data for quick lookup
  const redemptionMap = new Map(
    redemptions.map(r => [r.rewardPurchaseId, r])
  );
  
  // Separate unredeemed and redeemed purchases
  const unredemedPurchases = purchaseHistory.filter(p => !redeemedPurchaseIds.has(p.id));
  const redeemedItems = purchaseHistory.filter(p => redeemedPurchaseIds.has(p.id));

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
                      {item.imageUrl === "screen_time_default" ? (
                        <div 
                          className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-purple-600"
                          data-testid={`img-reward-${item.id}`}
                        >
                          <Timer className="w-16 h-16 text-white" />
                        </div>
                      ) : (
                        <img
                          src={item.imageUrl}
                          alt={item.itemName}
                          className="w-full h-full object-cover"
                          data-testid={`img-reward-${item.id}`}
                        />
                      )}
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

        {/* Your Rewards - Unredeemed */}
        {unredemedPurchases.length > 0 && (
          <div className="mb-8">
            <h2 className="text-2xl font-bold mb-4">Your Rewards - Ready to Redeem</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {ownedItems.map((item) => {
                const itemPurchaseCount = purchaseCountByItem[item.id] || 0;
                const itemUnredemedCount = unredemedPurchases.filter(
                  p => p.itemId === item.id
                ).length;

                if (itemUnredemedCount === 0) return null;

                // Get the first unredeemed purchase for this item to use for redeeming
                const firstUnredemedPurchase = unredemedPurchases.find(
                  p => p.itemId === item.id
                );

                if (!firstUnredemedPurchase) return null;

                return (
                  <Card key={item.id} className="overflow-hidden">
                    <div className="aspect-square relative bg-muted">
                      {item.imageUrl === "screen_time_default" ? (
                        <div 
                          className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-purple-600"
                          data-testid={`img-unredeemed-${item.id}`}
                        >
                          <Timer className="w-16 h-16 text-white" />
                        </div>
                      ) : (
                        <img
                          src={item.imageUrl}
                          alt={item.itemName}
                          className="w-full h-full object-cover"
                          data-testid={`img-unredeemed-${item.id}`}
                        />
                      )}
                      <div className="absolute top-2 right-2 flex items-center gap-1">
                        <div className="bg-yellow-500 text-white px-3 py-1 rounded-full text-sm font-semibold">
                          Ready
                        </div>
                        {itemUnredemedCount > 1 && (
                          <div className="bg-blue-600 text-white px-2 py-1 rounded-full text-xs font-bold min-w-7 text-center">
                            {itemUnredemedCount}
                          </div>
                        )}
                      </div>
                    </div>
                    <CardHeader>
                      <CardTitle className="text-lg" data-testid={`text-unredeemed-name-${item.id}`}>
                        {item.itemName}
                      </CardTitle>
                    </CardHeader>
                    <CardFooter>
                      <Button
                        onClick={() => handleRedeem(firstUnredemedPurchase)}
                        disabled={redemptionMutation.isPending}
                        className="w-full"
                        data-testid={`button-redeem-${item.id}`}
                      >
                        {redemptionMutation.isPending ? "Redeeming..." : "Redeem Reward"}
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* Redeemed Items */}
        {redeemedItems.length > 0 && (
          <div>
            <h2 className="text-2xl font-bold mb-4">Redeemed Items</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {redeemedItems.map((purchase) => {
                if (!purchase.item) return null;

                return (
                  <Card key={purchase.id} className="overflow-hidden opacity-75">
                    <div className="aspect-square relative bg-muted">
                      {purchase.item.imageUrl === "screen_time_default" ? (
                        <div 
                          className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-purple-600"
                          data-testid={`img-redeemed-${purchase.id}`}
                        >
                          <Timer className="w-16 h-16 text-white" />
                        </div>
                      ) : (
                        <img
                          src={purchase.item.imageUrl}
                          alt={purchase.item.itemName}
                          className="w-full h-full object-cover"
                          data-testid={`img-redeemed-${purchase.id}`}
                        />
                      )}
                      <div className="absolute top-2 right-2 bg-green-500 text-white px-3 py-1 rounded-full text-sm font-semibold flex items-center gap-1">
                        <Check className="w-4 h-4" />
                        Redeemed
                      </div>
                    </div>
                    <CardHeader>
                      <CardTitle className="text-lg" data-testid={`text-redeemed-name-${purchase.id}`}>
                        {purchase.item.itemName}
                      </CardTitle>
                      <div className="space-y-1">
                        <CardDescription className="text-xs">
                          Your parent has been notified
                        </CardDescription>
                        {redemptionMap.get(purchase.id) && (
                          <div className="text-xs text-muted-foreground">
                            {new Date(redemptionMap.get(purchase.id)!.redeemedAt).toLocaleDateString()} at{" "}
                            {new Date(redemptionMap.get(purchase.id)!.redeemedAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        )}
                      </div>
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
                {selectedItem.imageUrl === "screen_time_default" ? (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-purple-600">
                    <Timer className="w-16 h-16 text-white" />
                  </div>
                ) : (
                  <img
                    src={selectedItem.imageUrl}
                    alt={selectedItem.itemName}
                    className="w-full h-full object-cover"
                  />
                )}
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

      {/* Redemption Confirmation Dialog */}
      <Dialog open={showRedemptionDialog} onOpenChange={setShowRedemptionDialog}>
        <DialogContent className="max-w-sm max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Confirm Redemption</DialogTitle>
            <DialogDescription>
              Are you sure you want to redeem this reward? Your parent will be notified.
            </DialogDescription>
          </DialogHeader>
          
          {selectedRedemption && selectedRedemption.item && (
            <div className="py-4">
              <div className="w-40 h-40 relative bg-muted rounded-lg overflow-hidden mx-auto mb-4">
                {selectedRedemption.item.imageUrl === "screen_time_default" ? (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-purple-600">
                    <Timer className="w-16 h-16 text-white" />
                  </div>
                ) : (
                  <img
                    src={selectedRedemption.item.imageUrl}
                    alt={selectedRedemption.item.itemName}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="space-y-2">
                <h3 className="font-semibold text-lg">{selectedRedemption.item.itemName}</h3>
                <div className="pt-2 border-t text-sm text-muted-foreground">
                  <p>Your parent will receive a notification that you have redeemed this reward.</p>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowRedemptionDialog(false)}
              disabled={redemptionMutation.isPending}
              data-testid="button-cancel-redemption"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmRedemption}
              disabled={redemptionMutation.isPending}
              data-testid="button-confirm-redemption"
            >
              {redemptionMutation.isPending ? "Processing..." : "Confirm Redemption"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
