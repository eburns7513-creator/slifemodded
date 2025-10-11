import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Settings, User, BookOpen } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { UserProfileModal } from "./UserProfileModal";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

const BOOK_CATEGORIES = [
  "Children's Books (Non-Readers Ages 1-5)",
  "Children's Books (Kindergarten)",
  "Children's Books (1st Grade)",
  "Children's Books (2nd Grade)",
  "Children's Books (3rd-5th Grades)",
  "Children's Books (Middle School)",
  "Faith Based Books",
];

export function TopBar() {
  const { user, logout } = useAuth();
  const [, setLocation] = useLocation();
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(BOOK_CATEGORIES);
  const { toast } = useToast();

  const { data: displayPreferences } = useQuery<{ visibleCategories: string[] | null }>({
    queryKey: ["/api/user/display-preferences"],
    enabled: !!user,
  });

  useEffect(() => {
    if (displayPreferences?.visibleCategories) {
      setSelectedCategories(displayPreferences.visibleCategories);
    }
  }, [displayPreferences]);

  const savePreferencesMutation = useMutation({
    mutationFn: async (categories: string[]) => {
      if (categories.length === 0) {
        throw new Error("At least one category must be selected");
      }
      return apiRequest("POST", "/api/user/display-preferences", { visibleCategories: categories });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/display-preferences"] });
      toast({ title: "Settings saved", description: "Your category preferences have been updated." });
      setIsSettingsOpen(false);
    },
    onError: (error: Error) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to save settings.", 
        variant: "destructive" 
      });
    },
  });

  const handleSaveSettings = () => {
    if (selectedCategories.length === 0) {
      toast({ 
        title: "Validation Error", 
        description: "Please select at least one category.", 
        variant: "destructive" 
      });
      return;
    }
    savePreferencesMutation.mutate(selectedCategories);
  };

  const handleCategoryToggle = (category: string) => {
    setSelectedCategories(prev => 
      prev.includes(category)
        ? prev.filter(c => c !== category)
        : [...prev, category]
    );
  };

  const handleLogout = async () => {
    await logout();
    setLocation("/");
  };

  return (
    <>
      <header className="border-b bg-background">
        <div className="flex items-center justify-between h-14 px-4">
          <h1 className="font-heading text-xl font-bold" data-testid="text-storylife-logo">
            Storylife
          </h1>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsSettingsOpen(true)}
                  data-testid="button-display-settings"
                >
                  <Settings className="w-5 h-5" />
                </Button>

                {(user.isAdmin || user.userType !== "Reader") && (
                  <Button
                    size="sm"
                    onClick={() => setLocation("/manage")}
                    className="bg-green-600 hover:bg-green-700 text-white"
                    data-testid="button-open-book-creator"
                  >
                    <BookOpen className="w-5 h-5 mr-2" />
                    Book Creator/Editor
                  </Button>
                )}

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" data-testid="button-user-menu">
                      <User className="w-5 h-5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem
                      onClick={() => setIsProfileModalOpen(true)}
                      data-testid="menu-item-profile"
                    >
                      Profile
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleLogout} data-testid="menu-item-logout">
                      Logout
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={() => setLocation("/login")}
                  data-testid="button-login"
                >
                  Login
                </Button>
                <Button
                  onClick={() => setLocation("/register")}
                  data-testid="button-signup"
                >
                  Sign Up
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {user && (
        <UserProfileModal
          open={isProfileModalOpen}
          onOpenChange={setIsProfileModalOpen}
        />
      )}

      <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
        <DialogContent data-testid="modal-display-settings">
          <DialogHeader>
            <DialogTitle>Display Settings</DialogTitle>
            <DialogDescription>
              Select which categories to display on the home page
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {BOOK_CATEGORIES.map((category) => (
              <div key={category} className="flex items-center space-x-2">
                <Checkbox
                  id={category}
                  checked={selectedCategories.includes(category)}
                  onCheckedChange={() => handleCategoryToggle(category)}
                  data-testid={`checkbox-category-${category}`}
                />
                <Label htmlFor={category} className="text-sm cursor-pointer">
                  {category}
                </Label>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button
              variant="outline"
              onClick={() => setIsSettingsOpen(false)}
              data-testid="button-cancel-settings"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveSettings}
              disabled={savePreferencesMutation.isPending}
              data-testid="button-save-settings"
            >
              {savePreferencesMutation.isPending ? "Saving..." : "Save"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
