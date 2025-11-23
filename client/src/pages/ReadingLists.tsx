import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Trash2, Plus, BookOpen, Share2, ArrowLeft, Star } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { useLocation, Link } from "wouter";

interface ReadingList {
  id: string;
  userId: string;
  listName: string;
  pointBonus?: number;
  createdAt: Date;
}

interface AssignedReadingList {
  id: string;
  readingListId: string;
  parentUserId: string;
  childUserId: string;
  assignedAt: Date;
  list?: ReadingList;
  parentName?: string;
}

interface ReadingListItem {
  id: string;
  readingListId: string;
  bookId: string;
  addedAt: Date;
  book?: {
    id: string;
    title: string;
    category?: string;
    coverImageUrl?: string;
  };
}

interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  userType?: string;
}

export default function ReadingLists() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [newListName, setNewListName] = useState("");
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [selectedChildren, setSelectedChildren] = useState<string[]>([]);
  const [editingPointBonus, setEditingPointBonus] = useState<string>("");
  const [selectedChildUserId, setSelectedChildUserId] = useState<string | null>(null);

  if (!user) {
    setLocation("/login");
    return null;
  }

  const { data: lists = [] as ReadingList[], isLoading: listsLoading } = useQuery<ReadingList[]>({
    queryKey: ["/api/reading-lists"],
  });

  // Fetch child accounts for parent users
  const { data: childAccounts = [] } = useQuery<User[]>({
    queryKey: ["/api/family/children"],
    enabled: user?.userType === "Family/Team Account",
  });

  const { data: selectedListItems = [] as ReadingListItem[], isLoading: itemsLoading } = useQuery<ReadingListItem[]>({
    queryKey: ["/api/reading-lists", selectedListId, "items"],
    enabled: !!selectedListId,
    queryFn: async () => {
      if (!selectedListId) return [];
      return apiRequest("GET", `/api/reading-lists/${selectedListId}/books`);
    },
  });

  // Fetch quiz results for all books in the list
  const { data: quizResultsMap = {} as Record<string, boolean> } = useQuery({
    queryKey: ["/api/books", "quiz-results", selectedListItems.map((item) => item.bookId).join(","), selectedChildUserId],
    enabled: !!selectedListId && selectedListItems.length > 0,
    queryFn: async () => {
      const results: Record<string, boolean> = {};
      for (const item of selectedListItems) {
        try {
          // If viewing a specific child's progress, use the child-specific endpoint
          const endpoint = selectedChildUserId 
            ? `/api/books/${item.bookId}/quiz-result/${selectedChildUserId}`
            : `/api/books/${item.bookId}/quiz-result`;
          const response = await apiRequest("GET", endpoint);
          results[item.bookId] = response?.result !== null && response?.result !== undefined;
        } catch {
          results[item.bookId] = false;
        }
      }
      return results;
    },
  });

  // Fetch assignments for the selected list
  const { data: listAssignments = [] } = useQuery({
    queryKey: ["/api/reading-lists", selectedListId, "child-assignments"],
    enabled: !!selectedListId && user?.userType === "Family/Team Account",
    queryFn: async () => {
      if (!selectedListId) return [];
      return apiRequest("GET", `/api/reading-lists/${selectedListId}/child-assignments`);
    },
  });

  // Fetch all assignments for parent user (to determine which lists have been assigned)
  const { data: allAssignments = [] } = useQuery({
    queryKey: ["/api/reading-lists/all-assignments"],
    enabled: user?.userType === "Family/Team Account",
    queryFn: async () => {
      try {
        return await apiRequest("GET", "/api/reading-lists/all-assignments");
      } catch {
        return [];
      }
    },
  });

  // Fetch reading lists assigned to current user (child account)
  const { data: assignedLists = [] as AssignedReadingList[], isLoading: assignedListsLoading } = useQuery<AssignedReadingList[]>({
    queryKey: ["/api/reading-lists/assigned-to-me"],
    enabled: user?.userType !== "Family/Team Account",
  });

  // Fetch completion status for all assigned children
  const { data: childrenCompletionStatus = {} as Record<string, boolean> } = useQuery({
    queryKey: ["/api/reading-lists", selectedListId, "children-completion"],
    enabled: !!selectedListId && selectedListItems.length > 0 && listAssignments.length > 0 && user?.userType === "Family/Team Account",
    queryFn: async () => {
      const status: Record<string, boolean> = {};
      for (const assignment of listAssignments) {
        let isComplete = true;
        for (const item of selectedListItems) {
          try {
            const response = await apiRequest("GET", `/api/books/${item.bookId}/quiz-result/${assignment.childUserId}`);
            if (response?.result === null || response?.result === undefined) {
              isComplete = false;
              break;
            }
          } catch {
            isComplete = false;
            break;
          }
        }
        status[assignment.childUserId] = isComplete;
      }
      return status;
    },
  });

  // Clear selected child when changing lists
  useEffect(() => {
    if (selectedListId) {
      setSelectedChildUserId(null);
    }
  }, [selectedListId]);

  const createListMutation = useMutation({
    mutationFn: async (listName: string) => {
      return apiRequest("POST", "/api/reading-lists", { listName });
    },
    onSuccess: (newList) => {
      setNewListName("");
      setSelectedListId(newList.id);
      toast({ title: "Reading list created!" });
      queryClient.invalidateQueries({ queryKey: ["/api/reading-lists"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create list", variant: "destructive" });
    },
  });

  const deleteListMutation = useMutation({
    mutationFn: async (listId: string) => {
      await apiRequest("DELETE", `/api/reading-lists/${listId}`);
    },
    onSuccess: () => {
      setSelectedListId(null);
      toast({ title: "List deleted" });
      queryClient.invalidateQueries({ queryKey: ["/api/reading-lists"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete list", variant: "destructive" });
    },
  });

  const removeBookMutation = useMutation({
    mutationFn: async (bookId: string) => {
      if (!selectedListId) return;
      await apiRequest("DELETE", `/api/reading-lists/${selectedListId}/books/${bookId}`);
    },
    onSuccess: () => {
      toast({ title: "Book removed from list" });
      if (selectedListId) {
        queryClient.invalidateQueries({ queryKey: ["/api/reading-lists", selectedListId, "items"] });
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove book", variant: "destructive" });
    },
  });

  const assignListMutation = useMutation({
    mutationFn: async (childUserIds: string[]) => {
      if (!selectedListId) return;
      return apiRequest("POST", `/api/reading-lists/${selectedListId}/assign-children`, { childUserIds });
    },
    onSuccess: () => {
      toast({ title: "Reading list assigned to children!" });
      setShowAssignDialog(false);
      setSelectedChildren([]);
      if (selectedListId) {
        queryClient.invalidateQueries({ queryKey: ["/api/reading-lists", selectedListId, "child-assignments"] });
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to assign reading list", variant: "destructive" });
    },
  });

  const updateReadingListMutation = useMutation({
    mutationFn: async (data: { pointBonus: number }) => {
      if (!selectedListId) return;
      return apiRequest("PATCH", `/api/reading-lists/${selectedListId}`, data);
    },
    onSuccess: () => {
      toast({ title: "List updated successfully!" });
      setEditingPointBonus("");
      queryClient.invalidateQueries({ queryKey: ["/api/reading-lists"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update list", variant: "destructive" });
    },
  });

  const handleCreateList = async () => {
    if (!newListName.trim()) {
      toast({ title: "Error", description: "Please enter a list name", variant: "destructive" });
      return;
    }
    await createListMutation.mutateAsync(newListName);
  };

  const handleAssignList = async () => {
    if (selectedChildren.length === 0) {
      toast({ title: "Error", description: "Please select at least one child", variant: "destructive" });
      return;
    }
    await assignListMutation.mutateAsync(selectedChildren);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <TopBar />
      <div className="flex-1 p-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <h1 className="text-3xl font-bold">Reading Lists</h1>
            <Link href="/">
              <Button variant="outline" data-testid="button-back-home">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Home
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Left Panel - Create and List Your Lists */}
            <div className="lg:col-span-1">
              <Card className="p-4 space-y-6">
                {/* My Lists Section - Parent Accounts */}
                {user?.userType === "Family/Team Account" && (
                  <>
                    <div>
                      <h2 className="font-semibold text-lg mb-4">My Lists</h2>

                      {/* Create New List */}
                      <div className="space-y-3 mb-6">
                        <Input
                          placeholder="New list name..."
                          value={newListName}
                          onChange={(e) => setNewListName(e.target.value)}
                          data-testid="input-new-list-name"
                        />
                        <Button
                          onClick={handleCreateList}
                          disabled={!newListName.trim() || createListMutation.isPending}
                          className="w-full"
                          data-testid="button-create-list"
                        >
                          <Plus className="w-4 h-4 mr-2" />
                          Create List
                        </Button>
                      </div>

                      {/* My Lists - lists without assignments */}
                      {listsLoading ? (
                        <p className="text-sm text-muted-foreground">Loading lists...</p>
                      ) : lists.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No reading lists yet. Create one!</p>
                      ) : (
                        <div className="space-y-2 mb-6">
                          {lists
                            .filter((list: ReadingList) => !allAssignments.some((a: any) => a.readingListId === list.id))
                            .map((list: ReadingList) => (
                              <div key={list.id}>
                                <Button
                                  className="w-full justify-start bg-blue-600 hover:bg-blue-700 text-white dark:bg-blue-700 dark:hover:bg-blue-800"
                                  onClick={() => setSelectedListId(list.id)}
                                  data-testid={`button-select-list-${list.id}`}
                                >
                                  {list.listName}
                                </Button>
                              </div>
                            ))}
                        </div>
                      )}

                      {/* Assigned Lists section */}
                      <div className="border-t pt-4">
                        <h3 className="font-semibold text-base mb-4">Assigned Lists</h3>
                        {listsLoading ? (
                          <p className="text-sm text-muted-foreground">Loading lists...</p>
                        ) : lists.filter((list: ReadingList) => allAssignments.some((a: any) => a.readingListId === list.id)).length === 0 ? (
                          <p className="text-sm text-muted-foreground">No assigned lists yet.</p>
                        ) : (
                          <div className="space-y-2">
                            {lists
                              .filter((list: ReadingList) => allAssignments.some((a: any) => a.readingListId === list.id))
                              .map((list: ReadingList) => (
                                <div key={list.id}>
                                  <Button
                                    className="w-full justify-start bg-blue-600 hover:bg-blue-700 text-white dark:bg-blue-700 dark:hover:bg-blue-800"
                                    onClick={() => setSelectedListId(list.id)}
                                    data-testid={`button-select-assigned-list-${list.id}`}
                                  >
                                    {list.listName}
                                  </Button>
                                </div>
                              ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}

                {/* Assigned to Me Section */}
                {user?.userType !== "Family/Team Account" && (
                  <div>
                    <h2 className="font-semibold text-lg mb-4">My Lists</h2>
                    
                    {/* Create New List */}
                    <div className="space-y-3 mb-6">
                      <Input
                        placeholder="New list name..."
                        value={newListName}
                        onChange={(e) => setNewListName(e.target.value)}
                        data-testid="input-new-list-name"
                      />
                      <Button
                        onClick={handleCreateList}
                        disabled={!newListName.trim() || createListMutation.isPending}
                        className="w-full"
                        data-testid="button-create-list"
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Create List
                      </Button>
                    </div>

                    {listsLoading ? (
                      <p className="text-sm text-muted-foreground">Loading lists...</p>
                    ) : lists.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No reading lists yet.</p>
                    ) : (
                      <div className="space-y-2 mb-6">
                        {lists.map((list: ReadingList) => (
                          <div key={list.id}>
                            <Button
                              className="w-full justify-start bg-blue-600 hover:bg-blue-700 text-white dark:bg-blue-700 dark:hover:bg-blue-800"
                              onClick={() => setSelectedListId(list.id)}
                              data-testid={`button-select-list-${list.id}`}
                            >
                              {list.listName}
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="border-t pt-4">
                      <h3 className="font-semibold text-base mb-4">Assigned to Me</h3>
                      {assignedListsLoading ? (
                        <p className="text-sm text-muted-foreground">Loading assignments...</p>
                      ) : assignedLists.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No lists assigned to you yet.</p>
                      ) : (
                        <div className="space-y-2">
                          {assignedLists.map((assignment: AssignedReadingList) => {
                            // Don't show assigned lists that are also in "My Lists"
                            if (lists.some(l => l.id === assignment.readingListId)) {
                              return null;
                            }
                            return (
                              <div key={assignment.id}>
                                <Button
                                  className="w-full justify-start text-left bg-blue-600 hover:bg-blue-700 text-white dark:bg-blue-700 dark:hover:bg-blue-800"
                                  onClick={() => setSelectedListId(assignment.readingListId)}
                                  data-testid={`button-select-assigned-list-${assignment.readingListId}`}
                                >
                                  <div className="flex flex-col items-start min-w-0">
                                    <span className="truncate">{assignment.list?.listName || "Unknown"}</span>
                                    <span className="text-xs opacity-80">by {assignment.parentName}</span>
                                  </div>
                                </Button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </Card>
            </div>

            {/* Right Panel - List Contents */}
            <div className="lg:col-span-3">
              {selectedListId ? (
                <>
                <Card className="p-6">
                  <div className="flex flex-col gap-3 p-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <h2 className="font-semibold text-lg">
                          {lists.find((l: ReadingList) => l.id === selectedListId)?.listName ||
                           assignedLists.find((a: AssignedReadingList) => a.readingListId === selectedListId)?.list?.listName}
                        </h2>
                        {assignedLists.find((a: AssignedReadingList) => a.readingListId === selectedListId) && (
                          <p className="text-sm text-muted-foreground">
                            Assigned by {assignedLists.find((a: AssignedReadingList) => a.readingListId === selectedListId)?.parentName}
                          </p>
                        )}
                      </div>
                      {user?.userType !== "Family/Team Account" && (lists.find((l: ReadingList) => l.id === selectedListId)?.pointBonus || assignedLists.find((a: AssignedReadingList) => a.readingListId === selectedListId)?.list?.pointBonus) && (
                        (() => {
                          const isListComplete = selectedListItems.length > 0 && selectedListItems.every((item: ReadingListItem) => quizResultsMap[item.bookId]);
                          const bonusPoints = lists.find((l: ReadingList) => l.id === selectedListId)?.pointBonus || assignedLists.find((a: AssignedReadingList) => a.readingListId === selectedListId)?.list?.pointBonus;
                          
                          return (
                            <div className="flex items-center gap-2 whitespace-nowrap">
                              {!isListComplete && <span className="text-sm font-medium">Earn</span>}
                              <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" data-testid="icon-list-bonus-points" />
                              <span className="font-semibold text-lg">{bonusPoints}</span>
                              {isListComplete && <span className="text-sm font-medium">Earned</span>}
                            </div>
                          );
                        })()
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      {user?.userType === "Family/Team Account" && !assignedLists.some((a: AssignedReadingList) => a.readingListId === selectedListId) && (
                        <div className="flex items-center gap-2">
                          <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" data-testid="icon-bonus-points" />
                          <Input
                            type="number"
                            min="0"
                            value={editingPointBonus || lists.find((l: ReadingList) => l.id === selectedListId)?.pointBonus || 0}
                            onChange={(e) => setEditingPointBonus(e.target.value)}
                            className="w-20"
                            data-testid="input-point-bonus"
                          />
                          <Button
                            size="sm"
                            onClick={() => {
                              updateReadingListMutation.mutate({ pointBonus: parseInt(editingPointBonus || "0") });
                            }}
                            disabled={updateReadingListMutation.isPending}
                            data-testid="button-save-bonus"
                          >
                            Save
                          </Button>
                        </div>
                      )}
                      <div className="flex gap-2">
                        {user?.userType === "Family/Team Account" && childAccounts.length > 0 && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setShowAssignDialog(true)}
                            disabled={assignListMutation.isPending}
                            data-testid="button-assign-list"
                          >
                            <Share2 className="w-4 h-4 mr-2" />
                            Assign
                          </Button>
                        )}
                        {!assignedLists.some((a: AssignedReadingList) => a.readingListId === selectedListId) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteListMutation.mutate(selectedListId)}
                            disabled={deleteListMutation.isPending}
                            data-testid="button-delete-list"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {/* Assigned to section */}
                  {user?.userType === "Family/Team Account" && listAssignments.length > 0 && (
                    <div className="p-3 mb-6 bg-muted rounded-md">
                      <p className="text-xs font-medium text-muted-foreground mb-2">Assigned to: <span className="text-muted-foreground/70">(Click to view child's progress)</span></p>
                      <div className="flex flex-wrap gap-2">
                        {listAssignments.map((assignment: any) => {
                          const child = childAccounts.find((c) => c.id === assignment.childUserId);
                          const assignedDate = new Date(assignment.assignedAt).toLocaleDateString();
                          const isSelected = selectedChildUserId === assignment.childUserId;
                          const isComplete = childrenCompletionStatus[assignment.childUserId];
                          return (
                            <Badge 
                              key={assignment.id} 
                              className={`cursor-pointer transition-colors ${
                                isComplete
                                  ? 'bg-green-600 text-white dark:bg-green-700'
                                  : isSelected 
                                  ? 'bg-blue-600 text-white dark:bg-blue-700' 
                                  : 'bg-white text-gray-900 dark:bg-white dark:text-gray-900 hover:bg-gray-100'
                              }`}
                              onClick={() => setSelectedChildUserId(isSelected ? null : assignment.childUserId)}
                              data-testid={`badge-assigned-${assignment.childUserId}`}
                            >
                              {child?.firstName || child?.email || "Unknown"} • {assignedDate}
                            </Badge>
                          );
                        })}
                      </div>
                      {selectedChildUserId && (
                        <p className="text-xs text-muted-foreground mt-2">
                          Viewing progress for {childAccounts.find(c => c.id === selectedChildUserId)?.firstName || "this child"}
                        </p>
                      )}
                    </div>
                  )}

                  {itemsLoading ? (
                    <p className="text-muted-foreground">Loading books...</p>
                  ) : selectedListItems.length === 0 ? (
                    <p className="text-muted-foreground">No books in this list yet. Click the list icon on any book to add it!</p>
                  ) : (
                    <div className="space-y-3">
                      {selectedListItems.map((item: ReadingListItem) => {
                        const isCompleted = quizResultsMap[item.bookId];
                        return (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between p-3 border rounded-md transition-colors ${
                            isCompleted 
                              ? 'bg-green-600 border-green-700 text-white dark:bg-green-700 dark:border-green-800' 
                              : ''
                          }`}
                          data-testid={`item-book-${item.bookId}`}
                        >
                          <div className="flex-1">
                            <h3 className={`font-medium ${isCompleted ? 'line-through decoration-red-500' : ''}`}>{item.book?.title || "Unknown Book"}</h3>
                            <div className="flex gap-2 mt-2 items-center">
                              {item.book?.category && (
                                <Badge 
                                  variant={isCompleted ? "default" : "secondary"} 
                                  className={`inline-flex items-center justify-center h-fit py-1 ${isCompleted ? 'bg-white text-green-600' : ''}`} 
                                  data-testid={`badge-category-${item.bookId}`}
                                >
                                  {item.book.category}
                                </Badge>
                              )}
                              <p className={`text-xs ${isCompleted ? 'text-white' : 'text-muted-foreground'}`}>Added {new Date(item.addedAt).toLocaleDateString()}</p>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Link href={`/?book=${item.bookId}`}>
                              <Button
                                className={`border-0 focus-visible:ring-0 ${
                                  isCompleted 
                                    ? 'bg-white text-black hover:bg-gray-100' 
                                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                                }`}
                                size="sm"
                                data-testid={`button-open-book-${item.bookId}`}
                              >
                                <BookOpen className="w-4 h-4 mr-2" />
                                Open Book
                              </Button>
                            </Link>
                            {!assignedLists.some((a: AssignedReadingList) => a.readingListId === selectedListId) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => removeBookMutation.mutate(item.bookId)}
                                disabled={removeBookMutation.isPending}
                                data-testid={`button-remove-book-${item.bookId}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  )}
                </Card>

                {/* Assign Dialog */}
                <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
                  <DialogContent data-testid="dialog-assign-list">
                    <DialogHeader>
                      <DialogTitle>Assign Reading List to Children</DialogTitle>
                      <DialogDescription>Select which child accounts should have access to this reading list</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 max-h-64 overflow-y-auto">
                      {childAccounts.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No child accounts found</p>
                      ) : (
                        childAccounts.map((child) => (
                          <div key={child.id} className="flex items-center space-x-2">
                            <Checkbox
                              id={`child-${child.id}`}
                              checked={selectedChildren.includes(child.id)}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setSelectedChildren([...selectedChildren, child.id]);
                                } else {
                                  setSelectedChildren(selectedChildren.filter((id) => id !== child.id));
                                }
                              }}
                              data-testid={`checkbox-child-${child.id}`}
                            />
                            <label htmlFor={`child-${child.id}`} className="text-sm font-medium cursor-pointer">
                              {child.firstName || child.email}
                            </label>
                          </div>
                        ))
                      )}
                    </div>
                    <Button
                      onClick={handleAssignList}
                      disabled={selectedChildren.length === 0 || assignListMutation.isPending}
                      className="w-full"
                      data-testid="button-confirm-assign"
                    >
                      {assignListMutation.isPending ? "Assigning..." : "Assign List"}
                    </Button>
                  </DialogContent>
                </Dialog>
                </>
              ) : (
                <Card className="p-6 text-center text-muted-foreground">
                  Select a list to view and manage books
                </Card>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
