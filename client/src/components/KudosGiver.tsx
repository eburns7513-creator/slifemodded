import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Star } from "lucide-react";

interface Kudo {
  id: string;
  itemName: string;
  imageUrl: string;
  points: number;
  childUserId: string;
}

interface Child {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
}

interface KudosGiverProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function KudosGiver({ isOpen, onOpenChange }: KudosGiverProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [selectedKudoId, setSelectedKudoId] = useState<string>("");

  const { data: children = [] } = useQuery<Child[]>({
    queryKey: ["/api/family/children"],
    enabled: !!user && user.userType === "Family/Team Account" && isOpen,
  });

  const { data: kudos = [] } = useQuery<Kudo[]>({
    queryKey: ["/api/kudos/parent", selectedChildId],
    enabled: !!selectedChildId && isOpen,
  });

  const giveKudoMutation = useMutation({
    mutationFn: async () => {
      if (!selectedChildId || !selectedKudoId) {
        throw new Error("Please select both a child and a kudo");
      }
      return apiRequest("POST", "/api/kudos/give", {
        childUserId: selectedChildId,
        kudoId: selectedKudoId,
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Kudo given successfully!",
      });
      setSelectedKudoId("");
      // Invalidate parent's kudos list
      queryClient.invalidateQueries({ queryKey: ["/api/kudos/parent"] });
      // Refetch child's received kudos to show the new kudo immediately
      queryClient.refetchQueries({ queryKey: ["/api/kudos/received"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to give kudos",
        variant: "destructive",
      });
    },
  });

  const getChildName = (childId: string) => {
    const child = children.find((c) => c.id === childId);
    if (!child) return "Unknown";
    return child.firstName && child.lastName
      ? `${child.firstName} ${child.lastName}`
      : child.email;
  };

  const handleGiveKudo = async () => {
    giveKudoMutation.mutate();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Give Kudos</DialogTitle>
          <DialogDescription>
            Select a child and choose kudos to give them recognition
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Select Child</label>
            <Select value={selectedChildId} onValueChange={setSelectedChildId}>
              <SelectTrigger data-testid="select-child-for-kudo">
                <SelectValue placeholder="Choose a child" />
              </SelectTrigger>
              <SelectContent>
                {children.map((child) => (
                  <SelectItem key={child.id} value={child.id}>
                    {getChildName(child.id)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedChildId && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Select Kudos</label>
              {kudos.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No kudos available. Create kudos in Family Management first.
                </p>
              ) : (
                <ScrollArea className="h-64 border rounded-lg p-4">
                  <div className="space-y-3">
                    {kudos.map((kudo) => (
                      <button
                        key={kudo.id}
                        onClick={() => setSelectedKudoId(kudo.id)}
                        className={`w-full text-left p-3 border rounded-lg hover-elevate transition ${
                          selectedKudoId === kudo.id
                            ? "border-primary bg-primary/5"
                            : "border-border"
                        }`}
                        data-testid={`kudo-option-${kudo.id}`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded bg-muted overflow-hidden flex-shrink-0">
                            <img
                              src={kudo.imageUrl}
                              alt={kudo.itemName}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1">
                            <p className="font-medium text-sm">{kudo.itemName}</p>
                            {kudo.points > 0 && (
                              <div className="flex items-center gap-1 mt-1">
                                <Star className="w-4 h-4 fill-yellow-400 text-yellow-400 flex-shrink-0" />
                                <span className="text-xs text-muted-foreground">+{kudo.points}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              data-testid="button-cancel-give-kudo"
            >
              Cancel
            </Button>
            <Button
              onClick={handleGiveKudo}
              disabled={
                !selectedChildId ||
                !selectedKudoId ||
                giveKudoMutation.isPending
              }
              data-testid="button-give-kudo"
            >
              {giveKudoMutation.isPending ? "Giving..." : "Give Kudos"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
