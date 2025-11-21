import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useAuth } from "@/lib/auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Users, Send, Settings, Trash2 } from "lucide-react";

interface ChildAccount {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  bookCreatorEnabled: boolean;
  displayPreferences: {
    visibleCategories: string[] | null;
    preferredLanguageOnly: boolean | null;
    lockedByParent: boolean;
  } | null;
}

interface PointsRange {
  id: string;
  childUserId: string;
  fromPercentage: number;
  toPercentage: number;
  pointsValue: number;
}

interface Invitation {
  id: string;
  email: string;
  status: string;
  inviteCode: string;
  createdAt: string;
  expiresAt: string;
}

const BOOK_CATEGORIES = [
  "Children's Books (Non-Readers Ages 1-5)",
  "Children's Books (Kindergarten)",
  "Children's Books (1st Grade)",
  "Children's Books (2nd Grade)",
  "Children's Books (3rd-5th Grades)",
  "Children's Books (Middle School)",
  "Faith Based Books",
];

export default function FamilyManagement() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [inviteEmail, setInviteEmail] = useState("");
  const [selectedChild, setSelectedChild] = useState<string | null>(null);
  const [childCategories, setChildCategories] = useState<Record<string, string[]>>({});
  const [selectedChildForPoints, setSelectedChildForPoints] = useState<string | null>(null);
  const [pointsRanges, setPointsRanges] = useState<PointsRange[]>([]);
  const [newRange, setNewRange] = useState({ from: "", to: "", points: "" });

  const { data: children = [], isLoading: childrenLoading } = useQuery<ChildAccount[]>({
    queryKey: ["/api/family/children"],
    enabled: user?.userType === "Family/Team Account",
  });

  const { data: invitations = [] } = useQuery<Invitation[]>({
    queryKey: ["/api/family/invitations"],
    enabled: user?.userType === "Family/Team Account",
  });

  const sendInviteMutation = useMutation({
    mutationFn: async (email: string) => {
      return apiRequest("POST", "/api/family/send-invite", { email });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/family/invitations"] });
      toast({
        title: "Invitation sent",
        description: "An invitation has been sent to the email address.",
      });
      setInviteEmail("");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send invitation.",
        variant: "destructive",
      });
    },
  });

  const updateChildPreferencesMutation = useMutation({
    mutationFn: async ({ childUserId, visibleCategories }: { childUserId: string; visibleCategories: string[] }) => {
      return apiRequest("POST", "/api/family/child-preferences", { childUserId, visibleCategories });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/family/children"] });
      toast({
        title: "Settings updated",
        description: "Child account display preferences have been updated.",
      });
      setSelectedChild(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update child preferences.",
        variant: "destructive",
      });
    },
  });

  const updateBookCreatorAccessMutation = useMutation({
    mutationFn: async ({ childUserId, enabled }: { childUserId: string; enabled: boolean }) => {
      return apiRequest("POST", "/api/family/child-book-access", { childUserId, enabled });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/family/children"] });
      toast({
        title: "Book creator access updated",
        description: "Child account book creator access has been updated.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update book creator access.",
        variant: "destructive",
      });
    },
  });

  const handleSendInvite = () => {
    if (!inviteEmail || !inviteEmail.includes("@")) {
      toast({
        title: "Invalid email",
        description: "Please enter a valid email address.",
        variant: "destructive",
      });
      return;
    }
    sendInviteMutation.mutate(inviteEmail);
  };

  const handleManageChild = (childId: string) => {
    setSelectedChild(childId);
    const child = children.find((c) => c.id === childId);
    if (child?.displayPreferences?.visibleCategories) {
      setChildCategories((prev) => ({
        ...prev,
        [childId]: child.displayPreferences.visibleCategories,
      }));
    } else {
      setChildCategories((prev) => ({
        ...prev,
        [childId]: [...BOOK_CATEGORIES],
      }));
    }
  };

  const handleToggleCategory = (childId: string, category: string) => {
    setChildCategories((prev) => {
      const current = prev[childId] || [];
      if (current.includes(category)) {
        return { ...prev, [childId]: current.filter((c) => c !== category) };
      } else {
        return { ...prev, [childId]: [...current, category] };
      }
    });
  };

  const handleSaveChildPreferences = (childId: string) => {
    const visibleCategories = childCategories[childId] || [];
    if (visibleCategories.length === 0) {
      toast({
        title: "Validation error",
        description: "At least one category must be selected.",
        variant: "destructive",
      });
      return;
    }
    updateChildPreferencesMutation.mutate({ childUserId: childId, visibleCategories });
  };

  if (user?.userType !== "Family/Team Account") {
    return (
      <div className="container mx-auto p-4">
        <Card>
          <CardContent className="p-6">
            <p className="text-muted-foreground">This page is only available for Family/Team accounts.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold" data-testid="text-page-title">Family Account Management</h1>
          <p className="text-muted-foreground mt-2">Manage child accounts and their display settings</p>
        </div>
        <Link href="/">
          <Button variant="outline" data-testid="button-back-home">
            Back to Home
          </Button>
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Send className="w-5 h-5" />
              Send Invitation
            </CardTitle>
            <CardDescription>Invite new users to create child accounts</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="invite-email">Email Address</Label>
              <Input
                id="invite-email"
                type="email"
                placeholder="child@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                data-testid="input-invite-email"
              />
            </div>
            <Button
              onClick={handleSendInvite}
              disabled={sendInviteMutation.isPending}
              data-testid="button-send-invite"
              className="w-full"
            >
              {sendInviteMutation.isPending ? "Sending..." : "Send Invitation"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sent Invitations</CardTitle>
            <CardDescription>View pending and accepted invitations</CardDescription>
          </CardHeader>
          <CardContent>
            {invitations.length === 0 ? (
              <p className="text-sm text-muted-foreground">No invitations sent yet</p>
            ) : (
              <div className="space-y-2">
                {invitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between p-2 border rounded hover-elevate"
                    data-testid={`invitation-${inv.id}`}
                  >
                    <div>
                      <p className="text-sm font-medium" data-testid="text-invite-email">{inv.email}</p>
                      <p className="text-xs text-muted-foreground" data-testid="text-invite-status">
                        Status: {inv.status}
                      </p>
                    </div>
                    {inv.status === "pending" && (
                      <p className="text-xs text-muted-foreground">Code: {inv.inviteCode}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Child Accounts
          </CardTitle>
          <CardDescription>Manage display settings for each child account</CardDescription>
        </CardHeader>
        <CardContent>
          {childrenLoading ? (
            <p className="text-sm text-muted-foreground">Loading child accounts...</p>
          ) : children.length === 0 ? (
            <p className="text-sm text-muted-foreground">No child accounts yet</p>
          ) : (
            <div className="space-y-4">
              {children.map((child) => (
                <div key={child.id} className="border rounded-md p-4 space-y-3" data-testid={`child-account-${child.id}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium" data-testid="text-child-email">
                        {child.firstName && child.lastName
                          ? `${child.firstName} ${child.lastName}`
                          : child.email}
                      </p>
                      <p className="text-sm text-muted-foreground">{child.email}</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        selectedChild === child.id ? setSelectedChild(null) : handleManageChild(child.id)
                      }
                      data-testid={`button-manage-child-${child.id}`}
                    >
                      <Settings className="w-4 h-4 mr-2" />
                      {selectedChild === child.id ? "Cancel" : "Manage"}
                    </Button>
                  </div>

                  {selectedChild === child.id && (
                    <div className="space-y-3 pt-3 border-t">
                      <div className="space-y-3 pb-3 border-b">
                        <p className="text-sm font-medium">Book Creator Access</p>
                        <div className="flex items-center justify-between">
                          <div className="space-y-0.5">
                            <Label htmlFor={`book-creator-${child.id}`} className="font-normal">
                              Enable book creation
                            </Label>
                            <p className="text-sm text-muted-foreground">
                              Allow this child account to create and edit books
                            </p>
                          </div>
                          <Switch
                            id={`book-creator-${child.id}`}
                            checked={child.bookCreatorEnabled}
                            onCheckedChange={(enabled) =>
                              updateBookCreatorAccessMutation.mutate({ childUserId: child.id, enabled })
                            }
                            disabled={updateBookCreatorAccessMutation.isPending}
                            data-testid={`switch-book-creator-${child.id}`}
                          />
                        </div>
                      </div>
                      <p className="text-sm font-medium">Visible Categories</p>
                      <div className="space-y-2">
                        {BOOK_CATEGORIES.map((category) => (
                          <div key={category} className="flex items-center gap-2">
                            <Checkbox
                              id={`${child.id}-${category}`}
                              checked={childCategories[child.id]?.includes(category) || false}
                              onCheckedChange={() => handleToggleCategory(child.id, category)}
                              data-testid={`checkbox-category-${category}-${child.id}`}
                            />
                            <Label htmlFor={`${child.id}-${category}`} className="cursor-pointer">
                              {category}
                            </Label>
                          </div>
                        ))}
                      </div>
                      <Button
                        onClick={() => handleSaveChildPreferences(child.id)}
                        disabled={updateChildPreferencesMutation.isPending}
                        data-testid={`button-save-preferences-${child.id}`}
                        className="w-full"
                      >
                        {updateChildPreferencesMutation.isPending ? "Saving..." : "Save Settings"}
                      </Button>
                    </div>
                  )}

                  {!selectedChild && child.displayPreferences && (
                    <div className="text-sm text-muted-foreground pt-2 border-t">
                      Current categories:{" "}
                      {child.displayPreferences.visibleCategories?.join(", ") || "All categories"}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
