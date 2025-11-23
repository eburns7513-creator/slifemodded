import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface ReadingList {
  id: string;
  listName: string;
}

interface ReadingListModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookId: string;
}

export function ReadingListModal({ open, onOpenChange, bookId }: ReadingListModalProps) {
  const { toast } = useToast();
  const [newListName, setNewListName] = useState("");
  const [selectedListId, setSelectedListId] = useState<string>("");
  const [mode, setMode] = useState<"existing" | "new">("existing");

  const { data: lists = [] } = useQuery<ReadingList[]>({
    queryKey: ["/api/reading-lists"],
    enabled: open,
  });

  // Fetch assignment info for all lists to filter out assigned ones
  const { data: allListsAssignments = {} as Record<string, any[]> } = useQuery({
    queryKey: ["/api/reading-lists", "all-assignments"],
    enabled: open && lists.length > 0,
    queryFn: async () => {
      const assignmentsMap: Record<string, any[]> = {};
      for (const list of lists) {
        try {
          const assignments = await apiRequest("GET", `/api/reading-lists/${list.id}/child-assignments`);
          assignmentsMap[list.id] = assignments || [];
        } catch {
          assignmentsMap[list.id] = [];
        }
      }
      return assignmentsMap;
    },
  });

  const unassignedLists = lists.filter(list => !allListsAssignments[list.id] || allListsAssignments[list.id].length === 0);

  const createListMutation = useMutation({
    mutationFn: async (listName: string) => {
      return apiRequest("POST", "/api/reading-lists", { listName });
    },
    onSuccess: (newList) => {
      setSelectedListId(newList.id);
      toast({ title: "List created successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/reading-lists"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create list", variant: "destructive" });
    },
  });

  const addBookMutation = useMutation({
    mutationFn: async (listId: string) => {
      return apiRequest("POST", `/api/reading-lists/${listId}/books`, { bookId });
    },
    onSuccess: (_, listId) => {
      toast({ title: "Book added to reading list!" });
      onOpenChange(false);
      queryClient.invalidateQueries({ queryKey: ["/api/reading-lists"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reading-lists", listId, "items"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add book to list", variant: "destructive" });
    },
  });

  const handleCreateAndAdd = async () => {
    if (!newListName.trim()) {
      toast({ title: "Error", description: "Please enter a list name", variant: "destructive" });
      return;
    }
    try {
      const newList = await createListMutation.mutateAsync(newListName);
      if (newList?.id) {
        setNewListName("");
        await addBookMutation.mutateAsync(newList.id);
      }
    } catch (error) {
      console.error("Error creating and adding to list:", error);
      toast({ title: "Error", description: "Failed to create and add to list", variant: "destructive" });
    }
  };

  const handleAddToExisting = () => {
    if (!selectedListId) {
      toast({ title: "Error", description: "Please select a list", variant: "destructive" });
      return;
    }
    addBookMutation.mutate(selectedListId);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="modal-reading-list">
        <DialogHeader>
          <DialogTitle>Add to Reading List</DialogTitle>
          <DialogDescription>Create a new list or add to an existing one</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <RadioGroup value={mode} onValueChange={(value) => setMode(value as "existing" | "new")}>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="existing" id="existing" />
              <Label htmlFor="existing">Add to existing list</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="new" id="new" />
              <Label htmlFor="new">Create new list</Label>
            </div>
          </RadioGroup>

          {mode === "existing" && (
            <div className="space-y-2">
              {unassignedLists.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {lists.length === 0 ? "No reading lists yet. Create one first!" : "All reading lists have been assigned to children"}
                </p>
              ) : (
                <>
                  <Label htmlFor="list-select">Select a list</Label>
                  <Select value={selectedListId} onValueChange={setSelectedListId}>
                    <SelectTrigger id="list-select" data-testid="select-list">
                      <SelectValue placeholder="Choose a reading list..." />
                    </SelectTrigger>
                    <SelectContent>
                      {unassignedLists.map((list) => (
                        <SelectItem key={list.id} value={list.id}>
                          {list.listName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </>
              )}
              <Button
                onClick={handleAddToExisting}
                disabled={!selectedListId || addBookMutation.isPending}
                className="w-full"
                data-testid="button-add-to-list"
              >
                {addBookMutation.isPending ? "Adding..." : "Add to List"}
              </Button>
            </div>
          )}

          {mode === "new" && (
            <div className="space-y-2">
              <Input
                placeholder="Enter list name..."
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                data-testid="input-new-list-name"
              />
              <Button
                onClick={handleCreateAndAdd}
                disabled={!newListName.trim() || createListMutation.isPending || addBookMutation.isPending}
                className="w-full"
                data-testid="button-create-and-add"
              >
                {createListMutation.isPending || addBookMutation.isPending ? "Creating..." : "Create & Add"}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
