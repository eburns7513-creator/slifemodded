import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChevronLeft, ChevronRight, Heart, Settings2, Utensils, Smile, Package, Footprints, ShoppingBag, Star, Check, Sparkles, Paintbrush, Gamepad2, Bath } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";

interface InventoryItem {
  id: string;
  itemId: string;
  quantity: number;
  name: string;
  description: string | null;
  itemType: string;
  effectType: string | null;
  effectValue: number | null;
}

interface PetData {
  pet: {
    id: string;
    childUserId: string;
    petId: string;
    petName: string | null;
    petType: string;
    hunger: number;
    happiness: number;
    entertainment: number;
    health: number;
    age: number;
    lastFedAt: string | null;
    lastWashedAt: string | null;
    lastWalkedAt: string | null;
    pinnedItems?: string[];
  };
  inventory: InventoryItem[];
  skills: any[];
  activities: any[];
}

interface StoreItem {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  cost: number;
  itemType: string;
  effectType: string | null;
  effectValue: number | null;
}

interface StoreAccessory {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  accessoryType: string | null;
  cost: number;
}

interface StoreData {
  items: StoreItem[];
  accessories: StoreAccessory[];
  ownedItems: { itemId: string; quantity: number }[];
  ownedAccessories: string[];
  points: number;
}

interface PetStoreModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  petData?: PetData;
  handleApplyItem: (itemId: string, itemName: string, itemType: string) => Promise<void>;
  applyingItem: string | null;
  handleWalk: () => Promise<void>;
  isWalking: boolean;
  handlePlayWithBeachBall: () => Promise<void>;
  isPlayingWithBeachBall: boolean;
  storeData: StoreData | undefined;
  isLoading: boolean;
  getFilteredFoodItems: () => StoreItem[];
  getFilteredSpaItems: () => StoreItem[];
  getFilteredPlayAccessories: () => StoreAccessory[];
  getFilteredStyleAccessories: () => StoreAccessory[];
  renderItemCard: (item: StoreItem) => JSX.Element;
  renderAccessoryCard: (accessory: StoreAccessory) => JSX.Element;
  renderEmptyState: (label: string) => JSX.Element;
  pinnedItems: any[];
  pinItemMutation: any;
  showMyItems: boolean;
  setShowMyItems: (val: boolean) => void;
}

function PetStoreModal({
  open,
  onOpenChange,
  petData,
  handleApplyItem,
  applyingItem,
  handleWalk,
  isWalking,
  handlePlayWithBeachBall,
  isPlayingWithBeachBall,
  storeData,
  isLoading,
  getFilteredFoodItems,
  getFilteredSpaItems,
  getFilteredPlayAccessories,
  getFilteredStyleAccessories,
  renderItemCard,
  renderAccessoryCard,
  renderEmptyState,
  pinnedItems,
  pinItemMutation,
  showMyItems,
  setShowMyItems,
}: PetStoreModalProps) {
  // Create ownedAccessorySet to check if beach ball is owned
  const ownedAccessorySet = new Set(storeData?.ownedAccessories || []);
  
  // Find the beach ball accessory
  const beachBallAccessory = storeData?.accessories.find(a => 
    a.name.toLowerCase().includes('beach ball')
  );
  const isBeachBallOwned = beachBallAccessory ? ownedAccessorySet.has(beachBallAccessory.id) : false;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[80vh] flex flex-col p-6 mt-[400px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2" data-testid="text-pet-store-title">
            <ShoppingBag className="w-5 h-5" />
            Pet Store
          </DialogTitle>
          <DialogDescription className="sr-only">Purchase items and accessories for your pet</DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
            <span data-testid="text-store-points">{storeData?.points ?? 0} points</span>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="my-items-toggle" className="text-xs font-medium text-muted-foreground">My Items</label>
            <Switch
              id="my-items-toggle"
              checked={showMyItems}
              onCheckedChange={setShowMyItems}
              data-testid="switch-my-items"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : (
          <Tabs defaultValue="food" className="flex-1 flex flex-col min-h-0">
            <TabsList className="w-full" data-testid="tabs-pet-store">
              <TabsTrigger value="food" className="flex-1 gap-1" data-testid="tab-food">
                <Utensils className="w-3 h-3" /> Food
              </TabsTrigger>
              <TabsTrigger value="spa" className="flex-1 gap-1" data-testid="tab-spa">
                <Bath className="w-3 h-3" /> Spa
              </TabsTrigger>
              <TabsTrigger value="play" className="flex-1 gap-1" data-testid="tab-play">
                <Gamepad2 className="w-3 h-3" /> Play
              </TabsTrigger>
              <TabsTrigger value="style" className="flex-1 gap-1" data-testid="tab-style">
                <Paintbrush className="w-3 h-3" /> Style
              </TabsTrigger>
            </TabsList>

            <div className="flex-1 overflow-y-auto mt-2">
              <TabsContent value="food" className="mt-0">
                <div className="space-y-2">
                  {getFilteredFoodItems().length > 0 ? getFilteredFoodItems().map(renderItemCard) : renderEmptyState("food")}
                </div>
              </TabsContent>

              <TabsContent value="spa" className="mt-0">
                <div className="space-y-2">
                  {getFilteredSpaItems().length > 0 ? getFilteredSpaItems().map(renderItemCard) : renderEmptyState("spa")}
                </div>
              </TabsContent>

              <TabsContent value="play" className="mt-0">
                <div className="space-y-2">
                  <div className="flex items-center gap-3 bg-muted/50 rounded-md p-3">
                    <div className="flex items-center justify-center w-12 h-12 rounded-md bg-primary/10 shrink-0">
                      <Footprints className="w-6 h-6 text-green-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">Take Walk</p>
                      <p className="text-xs text-muted-foreground truncate">Go for a walk to increase happiness</p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6"
                        onClick={() => pinItemMutation.mutate({ id: 'walk', type: 'action', isPinned: !pinnedItems.includes('walk') })}
                      >
                        <Star className={`w-3 h-3 ${pinnedItems.includes('walk') ? 'text-yellow-500 fill-yellow-500' : 'text-muted-foreground'}`} />
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleWalk}
                        disabled={isWalking}
                      >
                        Go
                      </Button>
                    </div>
                  </div>
                  {isBeachBallOwned && (
                    <div className="flex items-center gap-3 bg-muted/50 rounded-md p-3">
                      <div className="flex items-center justify-center w-12 h-12 rounded-md bg-primary/10 shrink-0">
                        <Gamepad2 className="w-6 h-6 text-blue-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">Beach Ball</p>
                        <p className="text-xs text-muted-foreground truncate">Play with the beach ball</p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6"
                          onClick={() => pinItemMutation.mutate({ id: 'beach-ball', type: 'action', isPinned: !pinnedItems.includes('beach-ball') })}
                        >
                          <Star className={`w-3 h-3 ${pinnedItems.includes('beach-ball') ? 'text-yellow-500 fill-yellow-500' : 'text-muted-foreground'}`} />
                        </Button>
                        <Button
                          size="sm"
                          onClick={handlePlayWithBeachBall}
                          disabled={isPlayingWithBeachBall}
                        >
                          Go
                        </Button>
                      </div>
                    </div>
                  )}
                  {getFilteredPlayAccessories().length > 0 ? getFilteredPlayAccessories().map(renderAccessoryCard) : renderEmptyState("play")}
                </div>
              </TabsContent>

              <TabsContent value="style" className="mt-0">
                <div className="space-y-2">
                  {getFilteredStyleAccessories().length > 0 ? getFilteredStyleAccessories().map(renderAccessoryCard) : renderEmptyState("style")}
                </div>
              </TabsContent>
            </div>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}

function StatMeter({ label, value, maxValue, icon, color, onAdjust }: { 
  label: string; 
  value: number; 
  maxValue: number; 
  icon: React.ReactNode;
  color: string;
  onAdjust?: (amount: number) => void;
}) {
  const percentage = (value / maxValue) * 100;
  return (
    <div className="flex items-center gap-2">
      <div className={`${color}`}>{icon}</div>
      <div className="flex-1">
        <div className="flex justify-between text-xs mb-1">
          <div className="flex items-center gap-2">
            <span className="font-medium">{label}</span>
            {onAdjust && (
              <div className="flex items-center gap-1">
                <button 
                  onClick={() => onAdjust(-5)}
                  className="hover:text-primary transition-colors px-1"
                  title="Decrease"
                >
                  -
                </button>
                <button 
                  onClick={() => onAdjust(5)}
                  className="hover:text-primary transition-colors px-1"
                  title="Increase"
                >
                  +
                </button>
              </div>
            )}
          </div>
          <span className="text-muted-foreground">{value}/{maxValue}</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div 
            className={`h-full rounded-full transition-all duration-300 bg-yellow-500`}
            style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
          />
        </div>
      </div>
    </div>
  );
}

import leminhaGif from "/leminha_pet.gif";
import monkeyGif from "/monkey_pet.gif";
import rabbitGif from "/rabbit_pet.gif";
import owlGif from "/owl_pet.gif";
import leminhaDirty from "/leminha_dirty.png";
import monkeyDirty from "/monkey_dirty.gif";
import rabbitDirty from "/rabbit_dirty.png";
import owlDirty from "/owl_dirty.png";

interface VirtualPetViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const PETS = [
  {
    id: "leminha",
    name: "Leminha",
    description: "A friendly porcupine who loves stories.",
    status: "Leminha is happy to see you!",
    image: leminhaGif,
    dirtyImage: leminhaDirty,
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-5 h-5"
      >
        <circle cx="12" cy="9" r="6" />
        <ellipse cx="12" cy="20" rx="8" ry="4" />
        <circle cx="10" cy="8" r="1" fill="currentColor" />
        <circle cx="14" cy="8" r="1" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: "momo",
    name: "Momo",
    description: "A playful monkey who swings through the trees.",
    status: "Momo is ready for an adventure!",
    image: monkeyGif,
    dirtyImage: monkeyDirty,
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-5 h-5"
      >
        <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" />
        <path d="M8 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" />
        <path d="M16 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" />
        <path d="M9 15c.5 1 1.5 1.5 3 1.5s2.5-.5 3-1.5" />
      </svg>
    ),
  },
  {
    id: "bunbun",
    name: "Bunbun",
    description: "A gentle rabbit with very long ears.",
    status: "Bunbun is listening closely!",
    image: rabbitGif,
    dirtyImage: rabbitDirty,
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-5 h-5"
      >
        <path d="M9 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0" />
        <path d="M11 8V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v5" />
        <path d="M13 8V3a2 2 0 0 0-2-2 2 2 0 0 0-2 2v5" />
        <path d="M7 15c0 3 2 5 5 5s5-2 5-5" />
      </svg>
    ),
  },
  {
    id: "oliver",
    name: "Oliver",
    description: "A wise owl who knows many forest secrets.",
    status: "Oliver is watching over the forest!",
    image: owlGif,
    dirtyImage: owlDirty,
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-5 h-5"
      >
        <path d="M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
        <path d="M7 11c0 2 1.5 4 5 4s5-2 5-4" />
        <path d="M8 5.5 5 3" />
        <path d="M16 5.5 19 3" />
        <path d="M12 21c-5 0-9-4-9-9s4-9 9-9 9 4 9 9-4 9-9 9Z" />
      </svg>
    ),
  },
];

export function VirtualPetViewer({ open, onOpenChange }: VirtualPetViewerProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAdopting, setIsAdopting] = useState(false);
  const [petName, setPetName] = useState("");
  const [isRenaming, setIsRenaming] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [applyingItem, setApplyingItem] = useState<string | null>(null);
  const [showShowerAnimation, setShowShowerAnimation] = useState(false);
  const [showEatingAnimation, setShowEatingAnimation] = useState(false);
  const [showLeashAnimation, setShowLeashAnimation] = useState(false);
  const [showPetStore, setShowPetStore] = useState(false);
  const [showBeachBallAnimation, setShowBeachBallAnimation] = useState(false);
  const [showEntertainmentBoost, setShowEntertainmentBoost] = useState(false);
  const [wearingAccessories, setWearingAccessories] = useState<Set<string>>(new Set());

  const hasAdopted = !!user?.selectedPetId;

  // Fetch pet data when modal is open and pet is adopted
  const { data: petData, refetch: refetchPetData } = useQuery<PetData>({
    queryKey: ["/api/pet/data"],
    enabled: open && hasAdopted,
  });

  const pinnedItems = petData?.pet?.pinnedItems || [];
  
  // Refetch pet data and auth when modal opens to ensure up-to-date state
  useEffect(() => {
    if (open) {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      if (hasAdopted) {
        refetchPetData();
      }
    }
  }, [open, hasAdopted, refetchPetData]);

  // Set initial pet and name based on user's selection
  useEffect(() => {
    if (open && user?.selectedPetId) {
      const index = PETS.findIndex(p => p.id === user.selectedPetId);
      if (index !== -1) {
        setCurrentIndex(index);
      }
      setPetName(user?.selectedPetName || "");
      setIsRenaming(false);
    }
  }, [open, user?.selectedPetId, user?.selectedPetName]);

  const currentPet = PETS[currentIndex];
  
  // Calculate health as combined hunger + happiness
  const hunger = petData?.pet?.hunger ?? 50;
  const happiness = petData?.pet?.happiness ?? 50;
  const entertainment = petData?.pet?.entertainment ?? 50;
  const health = hunger + happiness; // Combined score, max 100

  const handlePrevious = () => {
    if (hasAdopted) return;
    setCurrentIndex((prev) => (prev === 0 ? PETS.length - 1 : prev - 1));
  };

  const handleNext = () => {
    if (hasAdopted) return;
    setCurrentIndex((prev) => (prev === PETS.length - 1 ? 0 : prev + 1));
  };

  const handleAdopt = async () => {
    try {
      setIsAdopting(true);
      await apiRequest("POST", "/api/user/pet", { 
        petId: currentPet.id,
        petName: petName.trim() || null
      });
      await queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      await queryClient.invalidateQueries({ queryKey: ["/api/pet/data"] });
      toast({
        title: user?.selectedPetId === currentPet.id ? "Pet Updated!" : "Pet Adopted!",
        description: petName.trim() 
          ? `You have named your pet ${petName.trim()}.` 
          : `You have successfully adopted ${currentPet.name}.`,
      });
      setIsRenaming(false);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to adopt pet",
        description: "Please try again later.",
      });
    } finally {
      setIsAdopting(false);
    }
  };

  const purchaseItemMutation = useMutation({
    mutationFn: async (itemId: string) => {
      await apiRequest("POST", "/api/pet/store/purchase-item", { itemId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pet/store"] });
      queryClient.invalidateQueries({ queryKey: ["/api/pet/data"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/points"] });
      toast({ title: "Purchased!", description: "Item added to your pet's inventory." });
    },
    onError: (error: any) => {
      const message = error?.message?.includes("Not enough points") ? "You don't have enough points for this item." : "Purchase failed. Please try again.";
      toast({ variant: "destructive", title: "Purchase Failed", description: message });
    },
  });

  const purchaseAccessoryMutation = useMutation({
    mutationFn: async (accessoryId: string) => {
      await apiRequest("POST", "/api/pet/store/purchase-accessory", { accessoryId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pet/store"] });
      queryClient.invalidateQueries({ queryKey: ["/api/pet/data"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/points"] });
      toast({ title: "Purchased!", description: "Accessory added to your collection." });
    },
    onError: (error: any) => {
      const message = error?.message?.includes("Not enough points") ? "You don't have enough points for this item." : error?.message?.includes("Already owned") ? "You already own this item." : "Purchase failed. Please try again.";
      toast({ variant: "destructive", title: "Purchase Failed", description: message });
    },
  });

  const handleApplyItem = async (itemId: string, itemName: string, itemType: string) => {
    try {
      setApplyingItem(itemId);
      await apiRequest("POST", "/api/pet/apply-item", { itemId });
      await queryClient.invalidateQueries({ queryKey: ["/api/pet/data"] });
      
      if (itemType === 'Washing') {
        setShowShowerAnimation(true);
        setTimeout(() => setShowShowerAnimation(false), 5000);
      } else if (itemType === 'Food') {
        setShowEatingAnimation(true);
        setTimeout(() => setShowEatingAnimation(false), 5000);
      } else if (itemName.toLowerCase().includes('beach ball')) {
        setShowBeachBallAnimation(true);
        setTimeout(() => setShowBeachBallAnimation(false), 5000);
        // Increase entertainment by 5 when beach ball is used from inventory
        await handleAdjustStat('entertainment', 5);
      }

      setShowInventory(false);

      toast({
        title: "Item Applied!",
        description: `${itemName} has been used on your pet.`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to apply item",
        description: "Please try again later.",
      });
    } finally {
      setApplyingItem(null);
    }
  };

  const handleAdjustStat = async (stat: 'hunger' | 'happiness' | 'entertainment', amount: number) => {
    try {
      await apiRequest("PATCH", "/api/pet/stats", { stat, amount });
      await queryClient.invalidateQueries({ queryKey: ["/api/pet/data"] });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to adjust stat",
        description: "Please try again later.",
      });
    }
  };

  const [isWalking, setIsWalking] = useState(false);
  const [isPlayingWithBeachBall, setIsPlayingWithBeachBall] = useState(false);
  const [showMyItems, setShowMyItems] = useState(false);

  const handleWalk = async () => {
    try {
      setIsWalking(true);
      await apiRequest("POST", "/api/pet/walk", {});
      await queryClient.invalidateQueries({ queryKey: ["/api/pet/data"] });
      
      if (currentPet.id === 'momo') {
        setShowLeashAnimation(true);
        setTimeout(() => setShowLeashAnimation(false), 5000);
      }
      
      setShowInventory(false);
      toast({
        title: "Walk Complete!",
        description: `${user?.selectedPetName || currentPet.name} enjoyed the walk!`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to walk pet",
        description: "Please try again later.",
      });
    } finally {
      setIsWalking(false);
    }
  };

  const handlePlayWithBeachBall = async () => {
    try {
      setIsPlayingWithBeachBall(true);
      setShowBeachBallAnimation(true);
      setTimeout(() => setShowBeachBallAnimation(false), 5000);
      // Increase entertainment by 5 when playing
      await handleAdjustStat('entertainment', 5);

      await queryClient.invalidateQueries({ queryKey: ["/api/pet/data"] });

      setShowPetStore(false);
      toast({
        title: "Playing!",
        description: `${user?.selectedPetName || currentPet.name} is having fun with the beach ball!`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to play",
        description: "Please try again later.",
      });
    } finally {
      setIsPlayingWithBeachBall(false);
    }
  };

  const pinItemMutation = useMutation({
    mutationFn: async ({ id, type, isPinned }: { id: string; type: 'item' | 'accessory' | 'action'; isPinned: boolean }) => {
      await apiRequest("POST", "/api/pet/pin-item", { id, type, isPinned });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pet/data"] });
    },
  });

  const { data: storeData, isLoading: isStoreLoading, refetch: refetchStore } = useQuery<StoreData>({
    queryKey: ["/api/pet/store"],
    enabled: open && hasAdopted,
  });

  const ownedItemMap = new Map(storeData?.ownedItems.map(i => [i.itemId, i.quantity]) || []);
  const ownedAccessorySet = new Set(storeData?.ownedAccessories || []);

  const foodItems = storeData?.items.filter(i => i.itemType === 'Food') || [];
  const spaItems = storeData?.items.filter(i => i.itemType === 'Washing') || [];
  const playAccessories = storeData?.accessories.filter(a => a.accessoryType === 'toy') || [];
  const styleAccessories = storeData?.accessories.filter(a => a.accessoryType !== 'toy') || [];

  const getFilteredFoodItems = () => showMyItems ? foodItems.filter(i => ownedItemMap.has(i.id)) : foodItems;
  const getFilteredSpaItems = () => showMyItems ? spaItems.filter(i => ownedItemMap.has(i.id)) : spaItems;
  const getFilteredPlayAccessories = () => showMyItems ? playAccessories.filter(a => ownedAccessorySet.has(a.id)) : playAccessories;
  const getFilteredStyleAccessories = () => showMyItems ? styleAccessories.filter(a => ownedAccessorySet.has(a.id)) : styleAccessories;

  const renderItemCard = (item: StoreItem) => {
    const ownedQty = ownedItemMap.get(item.id) || 0;
    return (
      <div key={item.id} className="flex items-center gap-3 bg-muted/50 rounded-md p-3" data-testid={`store-item-${item.id}`}>
        <div className="flex items-center justify-center w-12 h-12 rounded-md bg-primary/10 shrink-0">
          {item.imageUrl ? (
            <img src={item.imageUrl} alt={item.name} className="w-10 h-10 object-contain" />
          ) : item.itemType === 'Food' ? (
            <Utensils className="w-6 h-6 text-orange-500" />
          ) : (
            <Bath className="w-6 h-6 text-blue-500" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{item.name}</p>
          <p className="text-xs text-muted-foreground truncate">{item.description}</p>
          {ownedQty > 0 && (
            <p className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1 mt-0.5">
              <Check className="w-3 h-3" /> Owned: {ownedQty}
            </p>
          )}
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <div className="flex items-center gap-1">
            <span className="text-xs font-bold flex items-center gap-1">
              <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" /> {item.cost}
            </span>
            <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6"
              onClick={() => pinItemMutation.mutate({ id: item.id, type: 'item', isPinned: !pinnedItems.includes(item.id) })}
            >
              <Star className={`w-3 h-3 ${pinnedItems.includes(item.id) ? 'text-yellow-500 fill-yellow-500' : 'text-muted-foreground'}`} />
            </Button>
          </div>
          <div className="flex items-center gap-1">
            {ownedQty > 0 && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleApplyItem(item.id, item.name, item.itemType)}
                disabled={applyingItem === item.id}
              >
                {applyingItem === item.id ? "..." : "Use"}
              </Button>
            )}
            <Button
              size="sm"
              variant={ownedQty > 0 ? "outline" : "default"}
              onClick={() => purchaseItemMutation.mutate(item.id)}
              disabled={purchaseItemMutation.isPending || (storeData?.points || 0) < item.cost}
              data-testid={`button-buy-item-${item.id}`}
            >
              {purchaseItemMutation.isPending ? "..." : "Buy"}
            </Button>
          </div>
        </div>
      </div>
    );
  };

  const renderAccessoryCard = (accessory: StoreAccessory) => {
    const owned = ownedAccessorySet.has(accessory.id);
    const isWearing = wearingAccessories.has(accessory.id);
    const isStyle = accessory.accessoryType === 'style' || accessory.accessoryType === 'outfit';
    const isToy = accessory.accessoryType === 'toy';
    
    const toggleWear = () => {
      const newSet = new Set(wearingAccessories);
      if (newSet.has(accessory.id)) {
        newSet.delete(accessory.id);
      } else {
        newSet.add(accessory.id);
      }
      setWearingAccessories(newSet);
    };
    
    return (
      <div key={accessory.id} className="flex items-center gap-3 bg-muted/50 rounded-md p-3" data-testid={`store-accessory-${accessory.id}`}>
        <div className="flex items-center justify-center w-12 h-12 rounded-md bg-primary/10 shrink-0">
          {accessory.imageUrl ? (
            <img src={accessory.imageUrl} alt={accessory.name} className="w-10 h-10 object-contain" />
          ) : (
            <Sparkles className="w-6 h-6 text-purple-500" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{accessory.name}</p>
          <p className="text-xs text-muted-foreground truncate">{accessory.description}</p>
          {owned && (
            <p className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1 mt-0.5">
              <Check className="w-3 h-3" /> Purchased
            </p>
          )}
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <div className="flex items-center gap-1">
            <span className="text-xs font-bold flex items-center gap-1">
              <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" /> {accessory.cost}
            </span>
            {isToy && (
              <Button
                size="icon"
                variant="ghost"
                className="h-6 w-6"
                onClick={() => pinItemMutation.mutate({ id: accessory.id, type: 'accessory', isPinned: !pinnedItems.includes(accessory.id) })}
              >
                <Star className={`w-3 h-3 ${pinnedItems.includes(accessory.id) ? 'text-yellow-500 fill-yellow-500' : 'text-muted-foreground'}`} />
              </Button>
            )}
          </div>
          {owned ? (
            <div className="flex items-center gap-2">
              {isStyle ? (
                <Button
                  size="sm"
                  onClick={toggleWear}
                  className={isWearing ? 'bg-green-500 hover:bg-green-600 text-white' : 'bg-blue-500 hover:bg-blue-600 text-white'}
                  data-testid={`button-wear-${accessory.id}`}
                >
                  {isWearing ? 'Wearing' : 'Wear'}
                </Button>
              ) : isToy ? (
                <Button
                  size="sm"
                  onClick={() => {
                    if (accessory.name.toLowerCase().includes('beach ball')) {
                      handlePlayWithBeachBall();
                    }
                  }}
                  disabled={isPlayingWithBeachBall}
                  data-testid={`button-go-${accessory.id}`}
                >
                  Go
                </Button>
              ) : (
                <Button size="sm" variant="outline" disabled data-testid={`button-owned-${accessory.id}`}>
                  Owned
                </Button>
              )}
            </div>
          ) : (
            <Button
              size="sm"
              onClick={() => purchaseAccessoryMutation.mutate(accessory.id)}
              disabled={purchaseAccessoryMutation.isPending || (storeData?.points || 0) < accessory.cost}
              data-testid={`button-buy-accessory-${accessory.id}`}
            >
              {purchaseAccessoryMutation.isPending ? "..." : "Buy"}
            </Button>
          )}
        </div>
      </div>
    );
  };

  const renderEmptyState = (label: string) => (
    <p className="text-xs text-muted-foreground text-center py-4">
      {showMyItems ? `No ${label} items owned yet.` : `No ${label} items available.`}
    </p>
  );

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={hasAdopted ? "max-w-5xl h-auto flex flex-col p-6 overflow-visible" : "max-w-md h-auto flex flex-col p-6 overflow-visible"}>
        <DialogHeader>
          <div className={hasAdopted ? "flex items-center justify-between w-full" : "flex items-center justify-between"}>
            <DialogTitle className="flex items-center gap-2">
              {currentPet.icon}
              {hasAdopted ? `Virtual Pet - ${user.selectedPetName || currentPet.name}` : "Adopt a Pet"}
            </DialogTitle>
            {hasAdopted && (
              <div className="flex items-center gap-1">
                <DropdownMenu open={showInventory} onOpenChange={setShowInventory}>
                  <DropdownMenuTrigger asChild>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-8 w-8"
                      data-testid="button-pet-inventory"
                    >
                      <Package className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64">
                    <div className="p-2">
                      <h4 className="font-semibold text-sm mb-2 flex items-center gap-2">
                        <Package className="w-4 h-4" />
                        Inventory
                      </h4>
                      {petData?.inventory && petData.inventory.length > 0 ? (
                        <div className="space-y-2">
                          {petData.inventory.map((item) => (
                            <div 
                              key={item.id} 
                              className="flex items-center justify-between bg-muted/50 rounded-md p-2"
                            >
                              <div className="flex items-center gap-2">
                                <div className="flex items-center justify-center w-6 h-6 rounded bg-primary/10">
                                  {item.itemType === 'Food' ? (
                                    <Utensils className="w-3 h-3 text-orange-500" />
                                  ) : (
                                    <Smile className="w-3 h-3 text-blue-500" />
                                  )}
                                </div>
                                <div>
                                  <p className="text-xs font-medium">{item.name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    Qty: {item.quantity}
                                  </p>
                                </div>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-6 text-xs px-2"
                                onClick={(e) => {
                                  e.preventDefault();
                                  handleApplyItem(item.itemId, item.name, item.itemType);
                                }}
                                disabled={applyingItem === item.itemId}
                                data-testid={`button-apply-item-${item.itemId}`}
                              >
                                {applyingItem === item.itemId ? "..." : "Use"}
                              </Button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground text-center py-2">
                          No items in inventory
                        </p>
                      )}
                      <div className="border-t mt-2 pt-2">
                        <div className="flex items-center justify-between bg-muted/50 rounded-md p-2">
                          <div className="flex items-center gap-2">
                            <div className="flex items-center justify-center w-6 h-6 rounded bg-primary/10">
                              <Footprints className="w-3 h-3 text-green-500" />
                            </div>
                            <div>
                              <p className="text-xs font-medium">Take Walk</p>
                              <p className="text-xs text-muted-foreground">
                                +5 Entertainment
                              </p>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-6 text-xs px-2"
                            onClick={(e) => {
                              e.preventDefault();
                              handleWalk();
                            }}
                            disabled={isWalking}
                            data-testid="button-take-walk"
                          >
                            {isWalking ? "..." : "Go"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </DropdownMenuContent>
                </DropdownMenu>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-2" data-testid="button-pet-care">
                      <Heart className="w-4 h-4 text-red-500" />
                      Pet Care
                    </Button>
                  </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {pinnedItems.map((id: string) => {
              if (id === 'walk') {
                return (
                  <DropdownMenuItem key={id} onClick={handleWalk} disabled={isWalking}>
                    <Footprints className="w-4 h-4 mr-2" />
                    Take Walk
                  </DropdownMenuItem>
                );
              }
              if (id === 'beach-ball') {
                const beachBallOwned = storeData?.accessories.some(a => 
                  a.name.toLowerCase().includes('beach ball') && ownedAccessorySet.has(a.id)
                );
                return (
                  <DropdownMenuItem key={id} onClick={handlePlayWithBeachBall} disabled={isPlayingWithBeachBall || !beachBallOwned}>
                    <Gamepad2 className="w-4 h-4 mr-2" />
                    Beach Ball
                  </DropdownMenuItem>
                );
              }
              const item = storeData?.items.find(i => i.id === id);
              if (item) {
                const owned = ownedItemMap.get(item.id) || 0;
                return (
                  <DropdownMenuItem key={id} onClick={() => handleApplyItem(item.id, item.name, item.itemType)} disabled={owned === 0 || applyingItem === item.id}>
                    {item.itemType === 'Food' ? <Utensils className="w-4 h-4 mr-2" /> : <Bath className="w-4 h-4 mr-2" />}
                    {item.name} ({owned})
                  </DropdownMenuItem>
                );
              }
              const acc = storeData?.accessories.find(a => a.id === id);
              if (acc) {
                const owned = ownedAccessorySet.has(acc.id);
                return (
                  <DropdownMenuItem key={id} disabled={!owned}>
                    <Sparkles className="w-4 h-4 mr-2" />
                    {acc.name}
                  </DropdownMenuItem>
                );
              }
              return null;
            })}
            <DropdownMenuItem onClick={() => setShowPetStore(true)}>
              <ShoppingBag className="w-4 h-4 mr-2" />
              Actions
              <Button size="sm" variant="ghost" className="ml-auto h-6 px-2 no-default-hover-elevate">Select</Button>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setIsRenaming(true)}>
              <Settings2 className="w-4 h-4 mr-2" />
              Rename Pet
            </DropdownMenuItem>
          </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          </div>
          <DialogDescription className="sr-only">
            {hasAdopted 
              ? `Interactive view of your virtual pet ${user.selectedPetName || currentPet.name}.`
              : "Choose a friendly pet to join you on your reading adventure."}
          </DialogDescription>
        </DialogHeader>
        
        <div className={hasAdopted ? "flex flex-row gap-6 flex-1" : ""}>
          <div className={hasAdopted ? "flex-1 flex flex-col" : ""}>

        <div className="relative mt-4 group">
          <div className="rounded-xl overflow-hidden bg-gradient-to-b from-sky-100 to-green-100 dark:from-sky-900/30 dark:to-green-900/30 p-8 flex items-center justify-center border-2 border-primary/10 shadow-inner min-h-[300px] relative">
            {currentPet.id === 'momo' && hunger < 50 && (
              <div className="absolute top-[-27px] right-[24px] pointer-events-none z-0">
                <img 
                  src="/thinking_banana.png" 
                  alt="Hungry for banana" 
                  className="w-40 h-40 scale-x-[-1]"
                />
              </div>
            )}
            {currentPet.id === 'momo' && entertainment < 50 && (
              <div className="absolute top-[-27px] left-[24px] pointer-events-none z-0">
                <img 
                  src="/thinking_entertainment.png" 
                  alt="Wants to play" 
                  className="w-40 h-40"
                />
              </div>
            )}
            <img 
              key={currentPet.id}
              src={hasAdopted && happiness < 50 ? (currentPet as any).dirtyImage : currentPet.image} 
              alt={`${currentPet.name} the Pet`} 
              className="w-full h-auto max-w-[200px] pixelated drop-shadow-2xl animate-in fade-in zoom-in duration-300 relative z-10"
            />
            {showShowerAnimation && (
              <div className="absolute top-[9px] right-[9px] pointer-events-none z-30">
                <img 
                  src="/shower.gif" 
                  alt="Shower" 
                  className="w-48 h-48 object-contain"
                />
              </div>
            )}
            {showEatingAnimation && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
                <img 
                  src="/eating.gif" 
                  alt="Eating" 
                  className="w-40 h-40 object-contain mt-20"
                />
              </div>
            )}
            {showLeashAnimation && currentPet.id === 'momo' && (
              <div className="absolute bottom-[32px] left-[30px] pointer-events-none z-0">
                <img 
                  src="/leash.png" 
                  alt="Leash" 
                  className="w-[110px] h-[110px] object-contain"
                />
              </div>
            )}
            {showBeachBallAnimation && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                <img 
                  src="/beach_ball.gif" 
                  alt="Beach Ball Animation" 
                  className="w-48 h-48 object-contain"
                  style={{ transform: 'scale(0.85) translateY(35px)' }}
                />
              </div>
            )}
            {storeData?.accessories.some(a => a.name === 'Pretty Flower Shirt' && wearingAccessories.has(a.id)) && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
                <img 
                  src="/monkeyflowshirt.png" 
                  alt="Pretty Flower Shirt" 
                  className="w-full h-auto max-w-[125px] object-contain drop-shadow-lg"
                  style={{ transform: 'translateY(60px)' }}
                />
              </div>
            )}
            {storeData?.accessories.some(a => a.name === 'Rainbow Hat' && wearingAccessories.has(a.id)) && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
                <img 
                  src="/rainbowhat.png" 
                  alt="Rainbow Hat" 
                  className="w-full h-auto max-w-[125px] object-contain drop-shadow-lg"
                  style={{ transform: 'translateY(-75px)' }}
                />
              </div>
            )}
          </div>

          {!hasAdopted && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-20">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 bg-background/80 backdrop-blur-sm hover:bg-background rounded-full shadow-md"
                onClick={handlePrevious}
                data-testid="button-prev-pet"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <div className="flex gap-1.5 px-2">
                {PETS.map((_, index) => (
                  <div
                    key={index}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      index === currentIndex ? "w-6 bg-primary" : "w-1.5 bg-primary/20"
                    }`}
                  />
                ))}
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 bg-background/80 backdrop-blur-sm hover:bg-background rounded-full shadow-md"
                onClick={handleNext}
                data-testid="button-next-pet"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          )}
        </div>

        {hasAdopted && (
          <div className="mt-4 space-y-2 px-2">
            <StatMeter 
              label="Health" 
              value={health} 
              maxValue={100} 
              icon={<Heart className="w-4 h-4" />}
              color="text-red-500"
            />
            <StatMeter 
              label="Hunger" 
              value={hunger} 
              maxValue={50} 
              icon={<Utensils className="w-4 h-4" />}
              color="text-orange-500"
              onAdjust={(amount) => handleAdjustStat('hunger', amount)}
            />
            <StatMeter 
              label="Happiness" 
              value={happiness} 
              maxValue={50} 
              icon={<Smile className="w-4 h-4" />}
              color="text-yellow-500"
              onAdjust={(amount) => handleAdjustStat('happiness', amount)}
            />
            <div className="relative">
              <StatMeter 
                label="Entertainment" 
                value={entertainment} 
                maxValue={50} 
                icon={<Footprints className="w-4 h-4" />}
                color="text-green-500"
                onAdjust={(amount) => handleAdjustStat('entertainment', amount)}
              />
              {showEntertainmentBoost && (
                <div className="absolute right-0 -top-2 text-green-600 font-semibold text-sm animate-bounce">+5</div>
              )}
            </div>
          </div>
        )}

        
        <div className="mt-1 text-center space-y-4">
          <div className="space-y-1">
            <p className="text-lg font-bold text-primary">
              {hasAdopted 
                ? (user?.selectedPetName ? `${user.selectedPetName} is happy to see you!` : currentPet.status)
                : `Meet ${currentPet.name}!`}
            </p>
            <p className="text-sm text-muted-foreground">
              {currentPet.description}
            </p>
          </div>

          {(isRenaming || !hasAdopted) && (
            <div className="space-y-1 text-left">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground ml-1">
                Give your pet a name
              </label>
              <Input
                placeholder={`Enter a name for your ${currentPet.name.toLowerCase()}...`}
                value={petName}
                onChange={(e) => setPetName(e.target.value)}
                className="text-center font-bold text-lg h-10"
                data-testid="input-pet-name"
              />
            </div>
          )}

          {(isRenaming || !hasAdopted) && (
            <Button 
              className="w-full gap-2 py-4 h-12 text-lg font-bold"
              onClick={handleAdopt}
              disabled={isAdopting}
              data-testid="button-adopt-pet"
            >
              <Heart className={`w-5 h-5 ${isAdopting ? 'animate-pulse' : 'fill-current'}`} />
              {hasAdopted ? "Update Name" : "Adopt Me!"}
            </Button>
          )}
        </div>
          </div>

          {hasAdopted && (
            <div className="flex-1 flex flex-col min-h-[400px]">
              <div className="border-t-2 lg:border-t-0 lg:border-l-2 border-primary/20 pt-4 lg:pt-0 lg:pl-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <ShoppingBag className="w-5 h-5" />
                    <span className="font-semibold">Pet Store</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                    <span data-testid="text-store-points">{storeData?.points ?? 0} points</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 mb-3">
                  <label htmlFor="my-items-toggle-main" className="text-xs font-medium text-muted-foreground">My Items</label>
                  <Switch
                    id="my-items-toggle-main"
                    checked={showMyItems}
                    onCheckedChange={setShowMyItems}
                    data-testid="switch-my-items-side"
                  />
                </div>

                {isStoreLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                  </div>
                ) : (
                  <Tabs defaultValue="food" className="flex-1 flex flex-col min-h-0">
                    <TabsList className="w-full grid grid-cols-4" data-testid="tabs-pet-store-side">
                      <TabsTrigger value="food" className="gap-1 text-xs" data-testid="tab-food-side">
                        <Utensils className="w-3 h-3" /> Food
                      </TabsTrigger>
                      <TabsTrigger value="spa" className="gap-1 text-xs" data-testid="tab-spa-side">
                        <Bath className="w-3 h-3" /> Spa
                      </TabsTrigger>
                      <TabsTrigger value="play" className="gap-1 text-xs" data-testid="tab-play-side">
                        <Gamepad2 className="w-3 h-3" /> Play
                      </TabsTrigger>
                      <TabsTrigger value="style" className="gap-1 text-xs" data-testid="tab-style-side">
                        <Paintbrush className="w-3 h-3" /> Style
                      </TabsTrigger>
                    </TabsList>

                    <div className="flex-1 overflow-y-auto mt-2">
                      <TabsContent value="food" className="mt-0">
                        <div className="space-y-2">
                          {getFilteredFoodItems().length > 0 ? getFilteredFoodItems().map(renderItemCard) : renderEmptyState("food")}
                        </div>
                      </TabsContent>

                      <TabsContent value="spa" className="mt-0">
                        <div className="space-y-2">
                          {getFilteredSpaItems().length > 0 ? getFilteredSpaItems().map(renderItemCard) : renderEmptyState("spa")}
                        </div>
                      </TabsContent>

                      <TabsContent value="play" className="mt-0">
                        <div className="space-y-2">
                          <div className="flex items-center gap-3 bg-muted/50 rounded-md p-3">
                            <div className="flex items-center justify-center w-12 h-12 rounded-md bg-primary/10 shrink-0">
                              <Footprints className="w-6 h-6 text-green-500" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">Take Walk</p>
                              <p className="text-xs text-muted-foreground truncate">Go for a walk</p>
                            </div>
                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-6 w-6"
                                onClick={() => pinItemMutation.mutate({ id: 'walk', type: 'action', isPinned: !pinnedItems.includes('walk') })}
                              >
                                <Star className={`w-3 h-3 ${pinnedItems.includes('walk') ? 'text-yellow-500 fill-yellow-500' : 'text-muted-foreground'}`} />
                              </Button>
                              <Button
                                size="sm"
                                onClick={handleWalk}
                                disabled={isWalking}
                              >
                                Go
                              </Button>
                            </div>
                          </div>
                          {getFilteredPlayAccessories().length > 0 ? getFilteredPlayAccessories().map(renderAccessoryCard) : renderEmptyState("play")}
                        </div>
                      </TabsContent>

                      <TabsContent value="style" className="mt-0">
                        <div className="space-y-2">
                          {getFilteredStyleAccessories().length > 0 ? getFilteredStyleAccessories().map(renderAccessoryCard) : renderEmptyState("style")}
                        </div>
                      </TabsContent>
                    </div>
                  </Tabs>
                )}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
      <PetStoreModal 
        open={showPetStore} 
        onOpenChange={setShowPetStore}
        petData={petData}
        handleApplyItem={handleApplyItem}
        applyingItem={applyingItem}
        handleWalk={handleWalk}
        isWalking={isWalking}
        handlePlayWithBeachBall={handlePlayWithBeachBall}
        isPlayingWithBeachBall={isPlayingWithBeachBall}
        storeData={storeData}
        isLoading={isStoreLoading}
        getFilteredFoodItems={getFilteredFoodItems}
        getFilteredSpaItems={getFilteredSpaItems}
        getFilteredPlayAccessories={getFilteredPlayAccessories}
        getFilteredStyleAccessories={getFilteredStyleAccessories}
        renderItemCard={renderItemCard}
        renderAccessoryCard={renderAccessoryCard}
        renderEmptyState={renderEmptyState}
        pinnedItems={pinnedItems}
        pinItemMutation={pinItemMutation}
        showMyItems={showMyItems}
        setShowMyItems={setShowMyItems}
      />
    </>
  );
}
