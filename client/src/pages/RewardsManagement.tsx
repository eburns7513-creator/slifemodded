import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Upload, Star } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Child {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
}

interface RewardItem {
  id: string;
  itemName: string;
  imageUrl: string;
  pointsCost: number;
  parentUserId: string;
  childUserId: string;
  createdAt: string;
}

export default function RewardsManagement() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [itemName, setItemName] = useState("");
  const [pointsCost, setPointsCost] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");

  const { data: children = [] } = useQuery<Child[]>({
    queryKey: ["/api/family/children"],
    enabled: !!user && user.userType === "Family/Team Account",
  });

  const { data: rewardItems = [], isLoading: itemsLoading } = useQuery<RewardItem[]>({
    queryKey: ["/api/rewards/parent", selectedChildId],
    enabled: !!user && user.userType === "Family/Team Account" && !!selectedChildId,
  });

  const createItemMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await fetch("/api/rewards/items", {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to create reward item");
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rewards/parent"] });
      toast({
        title: "Success",
        description: "Reward item created successfully!",
      });
      setShowAddDialog(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: async (itemId: string) => {
      return apiRequest("DELETE", `/api/rewards/items/${itemId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rewards/parent"] });
      toast({
        title: "Success",
        description: "Reward item deleted successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete reward item",
        variant: "destructive",
      });
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const resetForm = () => {
    setItemName("");
    setPointsCost("");
    setSelectedFile(null);
    setPreviewUrl("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedChildId || !itemName || !pointsCost || !selectedFile) {
      toast({
        title: "Error",
        description: "Please fill in all fields and select an image",
        variant: "destructive",
      });
      return;
    }

    const formData = new FormData();
    formData.append("childUserId", selectedChildId);
    formData.append("itemName", itemName);
    formData.append("pointsCost", pointsCost);
    formData.append("image", selectedFile);

    createItemMutation.mutate(formData);
  };

  const handleDeleteItem = (itemId: string) => {
    if (confirm("Are you sure you want to delete this reward item?")) {
      deleteItemMutation.mutate(itemId);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Please log in to manage rewards.</p>
      </div>
    );
  }

  if (user.userType !== "Family/Team Account") {
    return (
      <div className="min-h-screen bg-background">
        <TopBar />
        <div className="max-w-7xl mx-auto px-6 py-8">
          <Card>
            <CardHeader>
              <CardTitle>Access Denied</CardTitle>
              <CardDescription>
                Only Family/Team accounts can manage reward items.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>
    );
  }

  const getChildName = (childId: string) => {
    const child = children.find((c) => c.id === childId);
    if (!child) return "Unknown";
    return child.firstName && child.lastName
      ? `${child.firstName} ${child.lastName}`
      : child.email;
  };

  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">Rewards Management</h1>
            <p className="text-muted-foreground mt-2">
              Create and manage reward items for your children
            </p>
          </div>
          <Button onClick={() => setShowAddDialog(true)} data-testid="button-add-reward">
            <Plus className="w-4 h-4 mr-2" />
            Add Reward Item
          </Button>
        </div>

        {/* Child Selector */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Select Child Account</CardTitle>
            <CardDescription>
              Choose which child's reward store you want to manage
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Select value={selectedChildId} onValueChange={setSelectedChildId}>
              <SelectTrigger data-testid="select-child">
                <SelectValue placeholder="Select a child account" />
              </SelectTrigger>
              <SelectContent>
                {children.map((child) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.firstName && child.lastName
                      ? `${child.firstName} ${child.lastName}`
                      : child.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* Reward Items */}
        {selectedChildId && (
          <div>
            <h2 className="text-2xl font-bold mb-4">
              Reward Items for {getChildName(selectedChildId)}
            </h2>

            {itemsLoading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary mx-auto mb-4" />
                <p className="text-muted-foreground">Loading items...</p>
              </div>
            ) : rewardItems.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-muted-foreground">
                    No reward items yet. Click "Add Reward Item" to create one.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {rewardItems.map((item) => (
                  <Card key={item.id} className="overflow-hidden">
                    <div className="aspect-square relative bg-muted">
                      <img
                        src={item.imageUrl}
                        alt={item.itemName}
                        className="w-full h-full object-cover"
                        data-testid={`img-reward-item-${item.id}`}
                      />
                    </div>
                    <CardHeader>
                      <CardTitle className="text-lg" data-testid={`text-item-name-${item.id}`}>
                        {item.itemName}
                      </CardTitle>
                      <CardDescription className="flex items-center gap-1">
                        <Star className="w-4 h-4 text-yellow-500" />
                        <span data-testid={`text-points-${item.id}`}>
                          {item.pointsCost} points
                        </span>
                      </CardDescription>
                    </CardHeader>
                    <CardFooter>
                      <Button
                        variant="destructive"
                        className="w-full"
                        onClick={() => handleDeleteItem(item.id)}
                        data-testid={`button-delete-${item.id}`}
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add Reward Item Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Reward Item</DialogTitle>
            <DialogDescription>
              Create a new reward item that your child can purchase with points
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="child-select">Child Account</Label>
              <Select 
                value={selectedChildId} 
                onValueChange={setSelectedChildId}
                required
              >
                <SelectTrigger id="child-select" data-testid="dialog-select-child">
                  <SelectValue placeholder="Select a child" />
                </SelectTrigger>
                <SelectContent>
                  {children.map((child) => (
                    <SelectItem key={child.id} value={child.id}>
                      {child.firstName && child.lastName
                        ? `${child.firstName} ${child.lastName}`
                        : child.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="item-name">Item Name</Label>
              <Input
                id="item-name"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g., Extra Screen Time"
                required
                data-testid="input-item-name"
              />
            </div>

            <div>
              <Label htmlFor="points-cost">Points Cost</Label>
              <Input
                id="points-cost"
                type="number"
                min="1"
                value={pointsCost}
                onChange={(e) => setPointsCost(e.target.value)}
                placeholder="e.g., 100"
                required
                data-testid="input-points-cost"
              />
            </div>

            <div>
              <Label htmlFor="image-upload">Reward Image</Label>
              <div className="mt-2">
                {previewUrl ? (
                  <div className="relative">
                    <img
                      src={previewUrl}
                      alt="Preview"
                      className="w-full h-48 object-cover rounded-lg"
                      data-testid="img-preview"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="absolute top-2 right-2"
                      onClick={() => {
                        setSelectedFile(null);
                        setPreviewUrl("");
                      }}
                    >
                      Change Image
                    </Button>
                  </div>
                ) : (
                  <label
                    htmlFor="image-upload"
                    className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50"
                  >
                    <Upload className="w-8 h-8 mb-2 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Click to upload image</p>
                    <input
                      id="image-upload"
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                      required
                      data-testid="input-image"
                    />
                  </label>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowAddDialog(false);
                  resetForm();
                }}
                disabled={createItemMutation.isPending}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createItemMutation.isPending}
                data-testid="button-create-item"
              >
                {createItemMutation.isPending ? "Creating..." : "Create Item"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
