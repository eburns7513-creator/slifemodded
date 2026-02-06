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
import { ChevronLeft, ChevronRight, Heart, Settings2, Utensils, Smile, Package, Footprints } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
  };
  inventory: InventoryItem[];
  skills: any[];
  activities: any[];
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

  const hasAdopted = !!user?.selectedPetId;

  // Fetch pet data when modal is open and pet is adopted
  const { data: petData, refetch: refetchPetData } = useQuery<PetData>({
    queryKey: ["/api/pet/data"],
    enabled: open && hasAdopted,
  });
  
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md h-auto flex flex-col p-6 overflow-visible">
        <DialogHeader>
          <div className="flex items-center justify-between">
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
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <Settings2 className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setIsRenaming(true)}>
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
                  className="w-40 h-40 scale-x-[-1]"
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
            <StatMeter 
              label="Entertainment" 
              value={entertainment} 
              maxValue={50} 
              icon={<Footprints className="w-4 h-4" />}
              color="text-green-500"
              onAdjust={(amount) => handleAdjustStat('entertainment', amount)}
            />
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
      </DialogContent>
    </Dialog>
  );
}
