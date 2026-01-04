import { useState, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { useAuth } from "@/lib/auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Users, Send, Settings, Trash2, Plus, Upload, Star, CheckCircle2, MessageSquare, ShoppingCart, Copy, Trophy, Timer, Clock } from "lucide-react";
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

interface RewardRedemption {
  id: string;
  childUserId: string;
  rewardPurchaseId: string;
  itemId: string;
  redeemedAt: string;
  item?: {
    itemName: string;
    imageUrl: string;
    pointsCost: number;
  };
}

interface Kudo {
  id: string;
  itemName: string;
  imageUrl: string;
  points: number;
  parentUserId: string;
  childUserId: string;
  createdAt: string;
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
  const [newRange, setNewRange] = useState({ from: "", to: "", points: "" });
  const [selectedChildForRewards, setSelectedChildForRewards] = useState<string>("");
  const [showAddRewardDialog, setShowAddRewardDialog] = useState(false);
  const [rewardItemName, setRewardItemName] = useState("");
  const [rewardPointsCost, setRewardPointsCost] = useState("");
  const [rewardSelectedFile, setRewardSelectedFile] = useState<File | null>(null);
  const [rewardPreviewUrl, setRewardPreviewUrl] = useState<string>("");
  const [rewardType, setRewardType] = useState<"screen_time" | "custom">("custom");
  const [screenTimeMinutes, setScreenTimeMinutes] = useState<string>("");
  const [selectedChildForRedemptions, setSelectedChildForRedemptions] = useState<string>("");
  const [parentMessagingEnabled, setParentMessagingEnabled] = useState(true);
  const [parentPurchasesEnabled, setParentPurchasesEnabled] = useState(true);
  const [showEditRewardDialog, setShowEditRewardDialog] = useState(false);
  const [editingRewardId, setEditingRewardId] = useState<string | null>(null);
  const [editRewardItemName, setEditRewardItemName] = useState("");
  const [editRewardPointsCost, setEditRewardPointsCost] = useState("");
  const [editRewardPreviewUrl, setEditRewardPreviewUrl] = useState<string>("");
  const [editRewardSelectedFile, setEditRewardSelectedFile] = useState<File | null>(null);
  const [selectedChildForKudos, setSelectedChildForKudos] = useState<string>("");
  const [showAddKudoDialog, setShowAddKudoDialog] = useState(false);
  const [kudoItemName, setKudoItemName] = useState("");
  const [kudoPoints, setKudoPoints] = useState("");
  const [kudoSelectedFile, setKudoSelectedFile] = useState<File | null>(null);
  const [kudoPreviewUrl, setKudoPreviewUrl] = useState<string>("");
  const [showEditKudoDialog, setShowEditKudoDialog] = useState(false);
  const [editingKudoId, setEditingKudoId] = useState<string | null>(null);
  const [editKudoItemName, setEditKudoItemName] = useState("");
  const [editKudoPoints, setEditKudoPoints] = useState("");
  const [editKudoPreviewUrl, setEditKudoPreviewUrl] = useState<string>("");
  const [editKudoSelectedFile, setEditKudoSelectedFile] = useState<File | null>(null);

  const getInviteUrl = (inviteCode: string) => {
    const baseUrl = window.location.origin;
    return `${baseUrl}/invite-register?invite=${inviteCode}`;
  };

  const { data: messagingSettings } = useQuery<{ messagingEnabled: boolean }>({
    queryKey: ["/api/family/messaging-settings"],
    enabled: user?.userType === "Family/Team Account",
  });

  const { data: purchasesSettings } = useQuery<{ purchasesEnabled: boolean }>({
    queryKey: ["/api/family/purchases-settings"],
    enabled: user?.userType === "Family/Team Account",
  });

  useEffect(() => {
    if (messagingSettings?.messagingEnabled !== undefined) {
      setParentMessagingEnabled(messagingSettings.messagingEnabled);
    }
  }, [messagingSettings]);

  useEffect(() => {
    if (purchasesSettings?.purchasesEnabled !== undefined) {
      setParentPurchasesEnabled(purchasesSettings.purchasesEnabled);
    }
  }, [purchasesSettings]);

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
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/family/invitations"] });
      
      if (data.emailError) {
        if (data.emailError.statusCode === 403) {
          toast({
            title: "Invitation created (email not sent)",
            description: `Email could not be sent. You can manually share this invite code: ${data.inviteCode}`,
          });
        } else {
          toast({
            title: "Invitation created (email not sent)",
            description: `Invitation created but email failed: ${data.emailError.message}. Share code: ${data.inviteCode}`,
          });
        }
      } else {
        toast({
          title: "Invitation sent",
          description: "An invitation has been sent to the email address.",
        });
      }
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

  const updateMessagingSettingsMutation = useMutation({
    mutationFn: async (messagingEnabled: boolean) => {
      return apiRequest("POST", "/api/family/messaging-settings", { messagingEnabled });
    },
    onSuccess: (data) => {
      setParentMessagingEnabled(data.messagingEnabled);
      queryClient.invalidateQueries({ queryKey: ["/api/family/messaging-settings"] });
      toast({
        title: "Settings updated",
        description: `Family Messenger has been ${data.messagingEnabled ? "enabled" : "disabled"}.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update messaging settings.",
        variant: "destructive",
      });
    },
  });

  const updatePurchasesSettingsMutation = useMutation({
    mutationFn: async (purchasesEnabled: boolean) => {
      return apiRequest("POST", "/api/family/purchases-settings", { purchasesEnabled });
    },
    onSuccess: (data) => {
      setParentPurchasesEnabled(data.purchasesEnabled);
      queryClient.invalidateQueries({ queryKey: ["/api/family/purchases-settings"] });
      toast({
        title: "Settings updated",
        description: `Purchases have been ${data.purchasesEnabled ? "enabled" : "disabled"}.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update purchases settings.",
        variant: "destructive",
      });
    },
  });

  const createPointsRangeMutation = useMutation({
    mutationFn: async (range: { childUserId: string; fromPercentage: number; toPercentage: number; pointsValue: number }) => {
      return apiRequest("POST", "/api/family/points-ranges", range);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/family/points-ranges", selectedChildForPoints] });
      toast({
        title: "Points range created",
        description: "Quiz points range has been created successfully.",
      });
      setNewRange({ from: "", to: "", points: "" });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create points range.",
        variant: "destructive",
      });
    },
  });

  const deletePointsRangeMutation = useMutation({
    mutationFn: async (rangeId: string) => {
      return apiRequest("DELETE", `/api/family/points-ranges/${rangeId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/family/points-ranges", selectedChildForPoints] });
      toast({
        title: "Points range deleted",
        description: "Quiz points range has been deleted.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete points range.",
        variant: "destructive",
      });
    },
  });

  const disableInvitationMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      return apiRequest("DELETE", `/api/family/invitations/${invitationId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/family/invitations"] });
      toast({
        title: "Invitation disabled",
        description: "The invitation has been disabled.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to disable invitation.",
        variant: "destructive",
      });
    },
  });

  const { data: childPointsRanges = [] } = useQuery<PointsRange[]>({
    queryKey: ["/api/family/points-ranges", selectedChildForPoints],
    enabled: !!selectedChildForPoints,
  });

  const { data: rewardItems = [], isLoading: rewardItemsLoading } = useQuery<RewardItem[]>({
    queryKey: ["/api/rewards/parent", selectedChildForRewards],
    enabled: !!selectedChildForRewards,
  });

  const { data: childRedemptions = [], isLoading: redemptionsLoading } = useQuery<RewardRedemption[]>({
    queryKey: ["/api/rewards/child-redemptions", selectedChildForRedemptions],
    enabled: !!selectedChildForRedemptions,
  });

  const { data: kudosList = [], isLoading: kudosLoading } = useQuery<Kudo[]>({
    queryKey: ["/api/kudos/parent"],
    enabled: user?.userType === "Family/Team Account",
  });

  const createRewardItemMutation = useMutation({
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
      setShowAddRewardDialog(false);
      resetRewardForm();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteRewardItemMutation = useMutation({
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

  const updateRewardItemMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const itemId = formData.get("itemId");
      const response = await fetch(`/api/rewards/items/${itemId}`, {
        method: "PUT",
        body: formData,
        credentials: "include",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update reward item");
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rewards/parent"] });
      toast({
        title: "Success",
        description: "Reward item updated successfully!",
      });
      setShowEditRewardDialog(false);
      resetEditRewardForm();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const createKudoMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await fetch("/api/kudos", {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to create kudo");
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kudos/parent"] });
      toast({
        title: "Success",
        description: "Kudo created successfully!",
      });
      setShowAddKudoDialog(false);
      resetKudoForm();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteKudoMutation = useMutation({
    mutationFn: async (kudoId: string) => {
      return apiRequest("DELETE", `/api/kudos/${kudoId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kudos/parent"] });
      toast({
        title: "Success",
        description: "Kudo deleted successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete kudo",
        variant: "destructive",
      });
    },
  });

  const updateKudoMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const kudoId = formData.get("kudoId");
      const response = await fetch(`/api/kudos/${kudoId}`, {
        method: "PUT",
        body: formData,
        credentials: "include",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update kudo");
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kudos/parent"] });
      toast({
        title: "Success",
        description: "Kudo updated successfully!",
      });
      setShowEditKudoDialog(false);
      resetEditKudoForm();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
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
      const visibleCategories = child.displayPreferences.visibleCategories;
      setChildCategories((prev) => ({
        ...prev,
        [childId]: visibleCategories,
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

  const resetRewardForm = () => {
    setRewardItemName("");
    setRewardPointsCost("");
    setRewardSelectedFile(null);
    setRewardPreviewUrl("");
    setRewardType("custom");
    setScreenTimeMinutes("");
  };

  const resetEditRewardForm = () => {
    setEditRewardItemName("");
    setEditRewardPointsCost("");
    setEditRewardSelectedFile(null);
    setEditRewardPreviewUrl("");
    setEditingRewardId(null);
  };

  const resetKudoForm = () => {
    setKudoItemName("");
    setKudoPoints("");
    setKudoSelectedFile(null);
    setKudoPreviewUrl("");
  };

  const resetEditKudoForm = () => {
    setEditKudoItemName("");
    setEditKudoPoints("");
    setEditKudoSelectedFile(null);
    setEditKudoPreviewUrl("");
    setEditingKudoId(null);
  };

  const handleKudoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setKudoSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setKudoPreviewUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEditKudoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setEditKudoSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setEditKudoPreviewUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleOpenEditKudoDialog = (kudo: Kudo) => {
    setEditingKudoId(kudo.id);
    setEditKudoItemName(kudo.itemName);
    setEditKudoPoints(kudo.points.toString());
    setEditKudoPreviewUrl(kudo.imageUrl);
    setEditKudoSelectedFile(null);
    setShowEditKudoDialog(true);
  };

  const handleRewardFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setRewardSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setRewardPreviewUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEditRewardFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setEditRewardSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setEditRewardPreviewUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleOpenEditRewardDialog = (item: RewardItem) => {
    setEditingRewardId(item.id);
    setEditRewardItemName(item.itemName);
    setEditRewardPointsCost(item.pointsCost.toString());
    setEditRewardPreviewUrl(item.imageUrl);
    setEditRewardSelectedFile(null);
    setShowEditRewardDialog(true);
  };

  const handleRewardSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Build the item name based on reward type
    let finalItemName = rewardItemName;
    if (rewardType === "screen_time" && screenTimeMinutes) {
      finalItemName = `${screenTimeMinutes} Minutes Screen Time`;
    }

    if (!selectedChildForRewards || !finalItemName || !rewardPointsCost) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    // For screen time, we use the default icon, for custom we require an image
    if (rewardType === "custom" && !rewardSelectedFile && !rewardPreviewUrl) {
      toast({
        title: "Error",
        description: "Please select an image for the custom reward",
        variant: "destructive",
      });
      return;
    }

    if (rewardType === "screen_time" && !screenTimeMinutes) {
      toast({
        title: "Error",
        description: "Please enter the amount of screen time in minutes",
        variant: "destructive",
      });
      return;
    }

    const formData = new FormData();
    formData.append("childUserId", selectedChildForRewards);
    formData.append("itemName", finalItemName);
    formData.append("pointsCost", rewardPointsCost);
    formData.append("rewardType", rewardType);
    if (rewardType === "screen_time") {
      formData.append("screenTimeMinutes", screenTimeMinutes);
    }
    if (rewardSelectedFile) {
      formData.append("image", rewardSelectedFile);
    }

    createRewardItemMutation.mutate(formData);
  };

  const handleEditRewardSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!editRewardItemName || !editRewardPointsCost) {
      toast({
        title: "Error",
        description: "Please fill in all fields",
        variant: "destructive",
      });
      return;
    }

    const formData = new FormData();
    formData.append("itemId", editingRewardId || "");
    formData.append("itemName", editRewardItemName);
    formData.append("pointsCost", editRewardPointsCost);
    if (editRewardSelectedFile) {
      formData.append("image", editRewardSelectedFile);
    }

    updateRewardItemMutation.mutate(formData);
  };

  const handleDeleteRewardItem = (itemId: string) => {
    if (confirm("Are you sure you want to delete this reward item?")) {
      deleteRewardItemMutation.mutate(itemId);
    }
  };

  const handleKudoSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!kudoItemName || !kudoSelectedFile) {
      toast({
        title: "Error",
        description: "Please fill in all fields and select an image",
        variant: "destructive",
      });
      return;
    }

    const formData = new FormData();
    formData.append("itemName", kudoItemName);
    formData.append("points", kudoPoints || "0");
    formData.append("image", kudoSelectedFile);

    createKudoMutation.mutate(formData);
  };

  const handleEditKudoSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!editKudoItemName) {
      toast({
        title: "Error",
        description: "Please fill in the item name",
        variant: "destructive",
      });
      return;
    }

    const formData = new FormData();
    formData.append("kudoId", editingKudoId || "");
    formData.append("itemName", editKudoItemName);
    formData.append("points", editKudoPoints || "0");
    if (editKudoSelectedFile) {
      formData.append("image", editKudoSelectedFile);
    }

    updateKudoMutation.mutate(formData);
  };

  const handleDeleteKudo = (kudoId: string) => {
    if (confirm("Are you sure you want to delete this kudo?")) {
      deleteKudoMutation.mutate(kudoId);
    }
  };

  const getChildName = (childId: string) => {
    const child = children.find((c) => c.id === childId);
    if (!child) return "Unknown";
    return child.firstName && child.lastName
      ? `${child.firstName} ${child.lastName}`
      : child.email;
  };

  const handleCreatePointsRange = () => {
    if (!selectedChildForPoints) return;

    const from = parseInt(newRange.from);
    const to = parseInt(newRange.to);
    const points = parseInt(newRange.points);

    if (isNaN(from) || isNaN(to) || isNaN(points)) {
      toast({
        title: "Validation error",
        description: "All fields must be valid numbers.",
        variant: "destructive",
      });
      return;
    }

    if (from < 0 || from > 100 || to < 0 || to > 100) {
      toast({
        title: "Validation error",
        description: "Percentages must be between 0 and 100.",
        variant: "destructive",
      });
      return;
    }

    if (from >= to) {
      toast({
        title: "Validation error",
        description: "From percentage must be less than To percentage.",
        variant: "destructive",
      });
      return;
    }

    if (points <= 0) {
      toast({
        title: "Validation error",
        description: "Points must be greater than 0.",
        variant: "destructive",
      });
      return;
    }

    createPointsRangeMutation.mutate({
      childUserId: selectedChildForPoints,
      fromPercentage: from,
      toPercentage: to,
      pointsValue: points,
    });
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

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5" />
            Parent Account Settings
          </CardTitle>
          <CardDescription>Configure settings for your Family/Team account</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between border-b pb-4">
            <div className="space-y-0.5">
              <Label htmlFor="parent-messaging" className="font-normal">
                Family Messenger
              </Label>
              <p className="text-sm text-muted-foreground">
                Enable or disable family messaging for your account
              </p>
            </div>
            <Switch
              id="parent-messaging"
              checked={parentMessagingEnabled}
              onCheckedChange={(enabled) =>
                updateMessagingSettingsMutation.mutate(enabled)
              }
              disabled={updateMessagingSettingsMutation.isPending}
              data-testid="switch-parent-messaging"
            />
          </div>
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="parent-purchases" className="font-normal">
                Enable Purchases
              </Label>
              <p className="text-sm text-muted-foreground">
                Allow children to purchase books
              </p>
            </div>
            <Switch
              id="parent-purchases"
              checked={parentPurchasesEnabled}
              onCheckedChange={(enabled) =>
                updatePurchasesSettingsMutation.mutate(enabled)
              }
              disabled={updatePurchasesSettingsMutation.isPending}
              data-testid="switch-parent-purchases"
            />
          </div>
        </CardContent>
      </Card>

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
            {invitations.filter(i => i.status !== "disabled").length === 0 ? (
              <p className="text-sm text-muted-foreground">No invitations</p>
            ) : (
              <div className="space-y-2">
                {invitations.filter(i => i.status !== "disabled").map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-start justify-between p-3 border rounded hover-elevate"
                    data-testid={`invitation-${inv.id}`}
                  >
                    <div className="flex-1 space-y-2">
                      <p className="text-sm font-medium" data-testid="text-invite-email">{inv.email}</p>
                      <p className="text-xs text-muted-foreground" data-testid="text-invite-status">
                        Status: {inv.status}
                      </p>
                      <div className="bg-muted p-2 rounded text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-muted-foreground font-medium">Invite URL:</p>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5 -mr-1"
                            onClick={() => {
                              navigator.clipboard.writeText(getInviteUrl(inv.inviteCode));
                              toast({
                                title: "Copied",
                                description: "Invite URL copied to clipboard",
                              });
                            }}
                            data-testid={`button-copy-invite-${inv.id}`}
                          >
                            <Copy className="w-3 h-3" />
                          </Button>
                        </div>
                        <p className="font-mono break-all text-blue-600 dark:text-blue-400" data-testid="text-invite-url">{getInviteUrl(inv.inviteCode)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 ml-2">
                      {inv.status === "pending" && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => disableInvitationMutation.mutate(inv.id)}
                          disabled={disableInvitationMutation.isPending}
                          data-testid={`button-disable-invite-${inv.id}`}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      )}
                    </div>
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

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Quiz Points Management
          </CardTitle>
          <CardDescription>Set quiz score ranges and points rewards for child accounts</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="child-select-points">Select Child Account</Label>
            <select
              id="child-select-points"
              className="w-full rounded-md border border-input bg-background px-3 py-2"
              value={selectedChildForPoints || ""}
              onChange={(e) => setSelectedChildForPoints(e.target.value || null)}
              data-testid="select-child-points"
            >
              <option value="">-- Select a child account --</option>
              {children.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.firstName && child.lastName
                    ? `${child.firstName} ${child.lastName} (${child.email})`
                    : child.email}
                </option>
              ))}
            </select>
          </div>

          {selectedChildForPoints && (
            <>
              <div className="space-y-3 pt-3 border-t">
                <p className="text-sm font-medium">Add Points Range</p>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="from-percentage">From %</Label>
                    <Input
                      id="from-percentage"
                      type="number"
                      min="0"
                      max="100"
                      value={newRange.from}
                      onChange={(e) => setNewRange({ ...newRange, from: e.target.value })}
                      data-testid="input-from-percentage"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="to-percentage">To %</Label>
                    <Input
                      id="to-percentage"
                      type="number"
                      min="0"
                      max="100"
                      value={newRange.to}
                      onChange={(e) => setNewRange({ ...newRange, to: e.target.value })}
                      data-testid="input-to-percentage"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="points-value">Points</Label>
                    <Input
                      id="points-value"
                      type="number"
                      min="1"
                      value={newRange.points}
                      onChange={(e) => setNewRange({ ...newRange, points: e.target.value })}
                      data-testid="input-points-value"
                    />
                  </div>
                </div>
                <Button
                  onClick={handleCreatePointsRange}
                  disabled={createPointsRangeMutation.isPending}
                  data-testid="button-add-range"
                  className="w-full"
                >
                  {createPointsRangeMutation.isPending ? "Adding..." : "Add Range"}
                </Button>
              </div>

              <div className="space-y-3 pt-3 border-t">
                <p className="text-sm font-medium">Current Points Ranges</p>
                {childPointsRanges.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No points ranges set for this child account.</p>
                ) : (
                  <div className="space-y-2">
                    {childPointsRanges.map((range) => (
                      <div
                        key={range.id}
                        className="flex items-center justify-between p-3 border rounded-md"
                        data-testid={`range-item-${range.id}`}
                      >
                        <div className="flex-1">
                          <p className="text-sm">
                            <span className="font-medium">{range.fromPercentage}% - {range.toPercentage}%</span>
                            {" = "}
                            <span className="text-primary font-semibold">{range.pointsValue} points</span>
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deletePointsRangeMutation.mutate(range.id)}
                          disabled={deletePointsRangeMutation.isPending}
                          data-testid={`button-delete-range-${range.id}`}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Star className="w-5 h-5" />
            Rewards Store Management
          </CardTitle>
          <CardDescription>Create and manage reward items that children can purchase with points</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="child-select-rewards">Select Child Account</Label>
            <Select value={selectedChildForRewards} onValueChange={setSelectedChildForRewards}>
              <SelectTrigger id="child-select-rewards" data-testid="select-child-rewards">
                <SelectValue placeholder="Select a child account" />
              </SelectTrigger>
              <SelectContent>
                {children.map((child) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.firstName && child.lastName
                      ? `${child.firstName} ${child.lastName} (${child.email})`
                      : child.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedChildForRewards && (
            <>
              <div className="space-y-3 pt-3 border-t">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">Reward Items for {getChildName(selectedChildForRewards)}</p>
                  <Button onClick={() => setShowAddRewardDialog(true)} size="sm" data-testid="button-add-reward">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Item
                  </Button>
                </div>

                {rewardItemsLoading ? (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">Loading items...</p>
                  </div>
                ) : rewardItems.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No reward items yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-4">
                    {rewardItems.map((item) => (
                      <div key={item.id} className="flex flex-col gap-2">
                        <div className="w-[100px] h-[100px] relative bg-muted rounded-md overflow-hidden">
                          {item.imageUrl === "screen_time_default" ? (
                            <div 
                              className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-purple-600"
                              data-testid={`img-reward-${item.id}`}
                            >
                              <Timer className="w-10 h-10 text-white" />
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
                        <div className="flex flex-col gap-1 w-[100px]">
                          <p className="text-xs font-medium truncate" data-testid={`text-reward-name-${item.id}`}>
                            {item.itemName}
                          </p>
                          <div className="flex items-center gap-1 text-xs">
                            <Star className="w-3 h-3 text-yellow-500 flex-shrink-0" />
                            <span className="truncate" data-testid={`text-reward-cost-${item.id}`}>{item.pointsCost} pts</span>
                          </div>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-auto p-1 text-xs flex-1"
                              onClick={() => handleOpenEditRewardDialog(item)}
                              data-testid={`button-edit-reward-${item.id}`}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-auto p-1 text-xs"
                              onClick={() => handleDeleteRewardItem(item.id)}
                              data-testid={`button-delete-reward-${item.id}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5" />
            Redeemed Rewards
          </CardTitle>
          <CardDescription>Review rewards redeemed by each child account</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="child-select-redemptions">Select Child Account</Label>
            <Select value={selectedChildForRedemptions} onValueChange={setSelectedChildForRedemptions}>
              <SelectTrigger id="child-select-redemptions" data-testid="select-child-redemptions">
                <SelectValue placeholder="Select a child account to view redemptions" />
              </SelectTrigger>
              <SelectContent>
                {children.map((child) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.firstName && child.lastName
                      ? `${child.firstName} ${child.lastName} (${child.email})`
                      : child.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedChildForRedemptions && (
            <div className="space-y-3 pt-3 border-t">
              {redemptionsLoading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Loading redemptions...</p>
                </div>
              ) : childRedemptions.length === 0 ? (
                <p className="text-sm text-muted-foreground">No redeemed rewards yet.</p>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-muted-foreground">
                    Total Redeemed: {childRedemptions.length} reward{childRedemptions.length !== 1 ? "s" : ""}
                  </p>
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {[...childRedemptions]
                      .sort((a, b) => new Date(b.redeemedAt).getTime() - new Date(a.redeemedAt).getTime())
                      .map((redemption) => (
                        <div
                          key={redemption.id}
                          className="flex items-start gap-3 p-3 border rounded-md hover-elevate"
                          data-testid={`redemption-item-${redemption.id}`}
                        >
                          {redemption.item?.imageUrl && (
                            <div className="w-12 h-12 rounded-md bg-muted flex-shrink-0 overflow-hidden">
                              <img
                                src={redemption.item.imageUrl}
                                alt={redemption.item.itemName}
                                className="w-full h-full object-cover"
                                data-testid={`img-redemption-${redemption.id}`}
                              />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1">
                                <p className="font-medium text-sm" data-testid={`text-redemption-name-${redemption.id}`}>
                                  {redemption.item?.itemName || "Unknown Item"}
                                </p>
                                <p className="text-xs text-muted-foreground mt-1" data-testid={`text-redemption-date-${redemption.id}`}>
                                  Redeemed: {new Date(redemption.redeemedAt).toLocaleDateString()} at{" "}
                                  {new Date(redemption.redeemedAt).toLocaleTimeString()}
                                </p>
                              </div>
                              <div className="flex flex-col items-end gap-1 flex-shrink-0">
                                <CheckCircle2 className="w-4 h-4 text-green-600" data-testid={`icon-redeemed-${redemption.id}`} />
                                {redemption.item?.pointsCost && (
                                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                                    <Star className="w-3 h-3 text-yellow-500" />
                                    {redemption.item.pointsCost}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Kudos Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="w-5 h-5" />
            Kudos
          </CardTitle>
          <CardDescription>Create and manage kudos for children (free, parent-only recognition)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Your Kudos Templates</p>
              <Button onClick={() => setShowAddKudoDialog(true)} size="sm" data-testid="button-add-kudo">
                <Plus className="w-4 h-4 mr-2" />
                Add Kudos
              </Button>
            </div>

            {kudosLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">Loading kudos...</p>
              </div>
            ) : kudosList.length === 0 ? (
              <p className="text-sm text-muted-foreground">No kudos yet. Create one to get started!</p>
            ) : (
              <div className="flex flex-wrap gap-4">
                {kudosList.map((kudo) => (
                  <div key={kudo.id} className="flex flex-col gap-2">
                    <div className="w-[100px] h-[100px] relative bg-muted rounded-md overflow-hidden">
                      <img
                        src={kudo.imageUrl}
                        alt={kudo.itemName}
                        className="w-full h-full object-cover"
                        data-testid={`img-kudo-${kudo.id}`}
                      />
                    </div>
                    <div className="flex flex-col gap-1 w-[100px]">
                      <p className="text-xs font-medium truncate" data-testid={`text-kudo-name-${kudo.id}`}>
                        {kudo.itemName}
                      </p>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-auto p-1 text-xs flex-1"
                          onClick={() => handleOpenEditKudoDialog(kudo)}
                          data-testid={`button-edit-kudo-${kudo.id}`}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-auto p-1 text-xs"
                          onClick={() => handleDeleteKudo(kudo.id)}
                          data-testid={`button-delete-kudo-${kudo.id}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Add Reward Item Dialog */}
      <Dialog open={showAddRewardDialog} onOpenChange={setShowAddRewardDialog}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Reward Item</DialogTitle>
            <DialogDescription>
              Create a new reward item for {selectedChildForRewards ? getChildName(selectedChildForRewards) : "child"}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRewardSubmit} className="space-y-4">
            {/* Standard Rewards Section */}
            <div>
              <Label className="text-sm font-medium">Standard Rewards</Label>
              <p className="text-xs text-muted-foreground mb-2">Select a standard reward type or create a custom one</p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setRewardType("screen_time");
                    setRewardItemName("");
                  }}
                  className={`flex flex-col items-center justify-center p-4 rounded-lg border-2 transition-all ${
                    rewardType === "screen_time" 
                      ? "border-primary bg-primary/10" 
                      : "border-muted hover:border-muted-foreground/50"
                  }`}
                  data-testid="button-select-screen-time"
                >
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-2 ${
                    rewardType === "screen_time" ? "bg-primary text-primary-foreground" : "bg-muted"
                  }`}>
                    <Timer className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-medium">Screen Time</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRewardType("custom");
                    setScreenTimeMinutes("");
                    setRewardItemName("");
                  }}
                  className={`flex flex-col items-center justify-center p-4 rounded-lg border-2 transition-all ${
                    rewardType === "custom" 
                      ? "border-primary bg-primary/10" 
                      : "border-muted hover:border-muted-foreground/50"
                  }`}
                  data-testid="button-select-custom"
                >
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-2 ${
                    rewardType === "custom" ? "bg-primary text-primary-foreground" : "bg-muted"
                  }`}>
                    <Star className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-medium">Custom</span>
                </button>
              </div>
            </div>

            {/* Screen Time Minutes - Only show when screen_time is selected */}
            {rewardType === "screen_time" && (
              <div>
                <Label htmlFor="screen-time-minutes">Screen Time (Minutes)</Label>
                <Input
                  id="screen-time-minutes"
                  type="number"
                  min="1"
                  value={screenTimeMinutes}
                  onChange={(e) => setScreenTimeMinutes(e.target.value)}
                  placeholder="e.g., 30"
                  required
                  data-testid="input-screen-time-minutes"
                />
                {screenTimeMinutes && (
                  <p className="text-sm text-muted-foreground mt-1">
                    Reward name: <span className="font-medium">{screenTimeMinutes} Minutes Screen Time</span>
                  </p>
                )}
              </div>
            )}

            {/* Item Name - Only show for custom rewards */}
            {rewardType === "custom" && (
              <div>
                <Label htmlFor="reward-item-name">Item Name</Label>
                <Input
                  id="reward-item-name"
                  value={rewardItemName}
                  onChange={(e) => setRewardItemName(e.target.value)}
                  placeholder="e.g., Ice Cream Trip"
                  required
                  data-testid="input-reward-name"
                />
              </div>
            )}

            <div>
              <Label htmlFor="reward-points-cost">Points Cost</Label>
              <Input
                id="reward-points-cost"
                type="number"
                min="1"
                value={rewardPointsCost}
                onChange={(e) => setRewardPointsCost(e.target.value)}
                placeholder="e.g., 100"
                required
                data-testid="input-reward-cost"
              />
            </div>

            {/* Reward Image - Show upload for custom, show preview for screen time */}
            <div>
              <Label htmlFor="reward-image">Reward Image {rewardType === "screen_time" && "(Optional)"}</Label>
              <div className="mt-2">
                {rewardType === "screen_time" && !rewardPreviewUrl && !rewardSelectedFile ? (
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-24 h-24 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                      <Timer className="w-12 h-12 text-white" />
                    </div>
                    <p className="text-xs text-muted-foreground">Default Screen Time icon will be used</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => document.getElementById("reward-image")?.click()}
                    >
                      Upload Custom Image
                    </Button>
                    <input
                      id="reward-image"
                      type="file"
                      accept="image/*"
                      onChange={handleRewardFileChange}
                      className="hidden"
                      data-testid="input-reward-image"
                    />
                  </div>
                ) : rewardPreviewUrl ? (
                  <div className="relative">
                    <img
                      src={rewardPreviewUrl}
                      alt="Preview"
                      className="w-full h-40 object-cover rounded-lg"
                      data-testid="img-reward-preview"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="absolute top-2 right-2"
                      onClick={() => {
                        setRewardSelectedFile(null);
                        setRewardPreviewUrl("");
                      }}
                    >
                      Change
                    </Button>
                  </div>
                ) : (
                  <label
                    htmlFor="reward-image"
                    className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50"
                  >
                    <Upload className="w-6 h-6 mb-1 text-muted-foreground" />
                    <p className="text-xs text-muted-foreground">Click to upload</p>
                    <input
                      id="reward-image"
                      type="file"
                      accept="image/*"
                      onChange={handleRewardFileChange}
                      className="hidden"
                      required={rewardType === "custom"}
                      data-testid="input-reward-image"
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
                  setShowAddRewardDialog(false);
                  resetRewardForm();
                }}
                disabled={createRewardItemMutation.isPending}
                data-testid="button-cancel-reward"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createRewardItemMutation.isPending}
                data-testid="button-submit-reward"
              >
                {createRewardItemMutation.isPending ? "Creating..." : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Reward Item Dialog */}
      <Dialog open={showEditRewardDialog} onOpenChange={setShowEditRewardDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Reward Item</DialogTitle>
            <DialogDescription>
              Update the reward item details
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleEditRewardSubmit} className="space-y-4">
            <div>
              <Label htmlFor="edit-reward-item-name">Item Name</Label>
              <Input
                id="edit-reward-item-name"
                value={editRewardItemName}
                onChange={(e) => setEditRewardItemName(e.target.value)}
                placeholder="e.g., Extra Screen Time"
                required
                data-testid="input-edit-reward-name"
              />
            </div>

            <div>
              <Label htmlFor="edit-reward-points-cost">Points Cost</Label>
              <Input
                id="edit-reward-points-cost"
                type="number"
                min="1"
                value={editRewardPointsCost}
                onChange={(e) => setEditRewardPointsCost(e.target.value)}
                placeholder="e.g., 100"
                required
                data-testid="input-edit-reward-cost"
              />
            </div>

            <div>
              <Label htmlFor="edit-reward-image">Reward Image (Optional)</Label>
              <div className="mt-2">
                {editRewardPreviewUrl ? (
                  <div className="relative">
                    <img
                      src={editRewardPreviewUrl}
                      alt="Preview"
                      className="w-full h-40 object-cover rounded-lg"
                      data-testid="img-edit-reward-preview"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="absolute top-2 right-2"
                      onClick={() => {
                        setEditRewardSelectedFile(null);
                        setEditRewardPreviewUrl("");
                      }}
                    >
                      Change
                    </Button>
                  </div>
                ) : (
                  <label
                    htmlFor="edit-reward-image"
                    className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50"
                  >
                    <Upload className="w-6 h-6 mb-1 text-muted-foreground" />
                    <p className="text-xs text-muted-foreground">Click to upload new image</p>
                    <input
                      id="edit-reward-image"
                      type="file"
                      accept="image/*"
                      onChange={handleEditRewardFileChange}
                      className="hidden"
                      data-testid="input-edit-reward-image"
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
                  setShowEditRewardDialog(false);
                  resetEditRewardForm();
                }}
                disabled={updateRewardItemMutation.isPending}
                data-testid="button-cancel-edit-reward"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={updateRewardItemMutation.isPending}
                data-testid="button-submit-edit-reward"
              >
                {updateRewardItemMutation.isPending ? "Updating..." : "Update"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Kudos Dialog */}
      <Dialog open={showAddKudoDialog} onOpenChange={setShowAddKudoDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Kudos Template</DialogTitle>
            <DialogDescription>
              Create a new kudos template you can give to children
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleKudoSubmit} className="space-y-4">
            <div>
              <Label htmlFor="kudo-item-name">Kudos Name</Label>
              <Input
                id="kudo-item-name"
                value={kudoItemName}
                onChange={(e) => setKudoItemName(e.target.value)}
                placeholder="e.g., Great Job On Homework"
                required
                data-testid="input-kudo-name"
              />
            </div>

            <div>
              <Label htmlFor="kudo-points">Points Value (Optional)</Label>
              <Input
                id="kudo-points"
                type="number"
                value={kudoPoints}
                onChange={(e) => setKudoPoints(e.target.value)}
                placeholder="e.g., 10"
                min="0"
                data-testid="input-kudo-points"
              />
            </div>

            <div>
              <Label htmlFor="kudo-image">Kudos Image</Label>
              <div className="mt-2">
                {kudoPreviewUrl ? (
                  <div className="relative">
                    <img
                      src={kudoPreviewUrl}
                      alt="Preview"
                      className="w-full h-40 object-cover rounded-lg"
                      data-testid="img-kudo-preview"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="absolute top-2 right-2"
                      onClick={() => {
                        setKudoSelectedFile(null);
                        setKudoPreviewUrl("");
                      }}
                    >
                      Change
                    </Button>
                  </div>
                ) : (
                  <label
                    htmlFor="kudo-image"
                    className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50"
                  >
                    <Upload className="w-6 h-6 mb-1 text-muted-foreground" />
                    <p className="text-xs text-muted-foreground">Click to upload</p>
                    <input
                      id="kudo-image"
                      type="file"
                      accept="image/*"
                      onChange={handleKudoFileChange}
                      className="hidden"
                      required
                      data-testid="input-kudo-image"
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
                  setShowAddKudoDialog(false);
                  resetKudoForm();
                }}
                disabled={createKudoMutation.isPending}
                data-testid="button-cancel-kudo"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createKudoMutation.isPending}
                data-testid="button-submit-kudo"
              >
                {createKudoMutation.isPending ? "Creating..." : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Kudo Dialog */}
      <Dialog open={showEditKudoDialog} onOpenChange={setShowEditKudoDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Kudo</DialogTitle>
            <DialogDescription>
              Update the kudo details
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleEditKudoSubmit} className="space-y-4">
            <div>
              <Label htmlFor="edit-kudo-item-name">Kudo Name</Label>
              <Input
                id="edit-kudo-item-name"
                value={editKudoItemName}
                onChange={(e) => setEditKudoItemName(e.target.value)}
                placeholder="e.g., Great Job On Homework"
                required
                data-testid="input-edit-kudo-name"
              />
            </div>

            <div>
              <Label htmlFor="edit-kudo-points">Points Value (Optional)</Label>
              <Input
                id="edit-kudo-points"
                type="number"
                value={editKudoPoints}
                onChange={(e) => setEditKudoPoints(e.target.value)}
                placeholder="e.g., 10"
                min="0"
                data-testid="input-edit-kudo-points"
              />
            </div>

            <div>
              <Label htmlFor="edit-kudo-image">Kudo Image (Optional)</Label>
              <div className="mt-2">
                {editKudoPreviewUrl ? (
                  <div className="relative">
                    <img
                      src={editKudoPreviewUrl}
                      alt="Preview"
                      className="w-full h-40 object-cover rounded-lg"
                      data-testid="img-edit-kudo-preview"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="absolute top-2 right-2"
                      onClick={() => {
                        setEditKudoSelectedFile(null);
                        setEditKudoPreviewUrl("");
                      }}
                    >
                      Change
                    </Button>
                  </div>
                ) : (
                  <label
                    htmlFor="edit-kudo-image"
                    className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50"
                  >
                    <Upload className="w-6 h-6 mb-1 text-muted-foreground" />
                    <p className="text-xs text-muted-foreground">Click to upload new image</p>
                    <input
                      id="edit-kudo-image"
                      type="file"
                      accept="image/*"
                      onChange={handleEditKudoFileChange}
                      className="hidden"
                      data-testid="input-edit-kudo-image"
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
                  setShowEditKudoDialog(false);
                  resetEditKudoForm();
                }}
                disabled={updateKudoMutation.isPending}
                data-testid="button-cancel-edit-kudo"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={updateKudoMutation.isPending}
                data-testid="button-submit-edit-kudo"
              >
                {updateKudoMutation.isPending ? "Updating..." : "Update"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
