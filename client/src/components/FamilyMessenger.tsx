import { useState, useEffect } from "react";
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
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";

interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  userType?: string;
}

interface FamilyMessengerProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FamilyMessenger({ isOpen, onOpenChange }: FamilyMessengerProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
  const [messageTitle, setMessageTitle] = useState("");

  // Fetch child accounts for parent users
  const { data: childAccounts = [] } = useQuery<User[]>({
    queryKey: ["/api/family/children"],
    enabled: user?.userType === "Family/Team Account" && isOpen,
  });

  // Fetch parent user for child accounts
  const { data: parentUser } = useQuery<User>({
    queryKey: ["/api/family/parent"],
    enabled: user?.userType !== "Family/Team Account" && isOpen,
  });

  // Get available users to message with
  const availableUsers = user?.userType === "Family/Team Account" ? childAccounts : parentUser ? [parentUser] : [];

  const createConversationMutation = useMutation({
    mutationFn: async () => {
      if (selectedParticipants.length === 0) {
        throw new Error("Please select at least one participant");
      }
      if (!messageTitle.trim()) {
        throw new Error("Please enter a conversation title");
      }
      return apiRequest("POST", "/api/messages/conversations", {
        participantIds: selectedParticipants,
        title: messageTitle,
      });
    },
    onSuccess: () => {
      toast({ title: "Conversation created!" });
      setSelectedParticipants([]);
      setMessageTitle("");
      onOpenChange(false);
      queryClient.invalidateQueries({ queryKey: ["/api/messages/conversations"] });
    },
    onError: (error: Error) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to create conversation", 
        variant: "destructive" 
      });
    },
  });

  const handleToggleParticipant = (userId: string) => {
    setSelectedParticipants(prev =>
      prev.includes(userId)
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  useEffect(() => {
    if (!isOpen) {
      setSelectedParticipants([]);
      setMessageTitle("");
    }
  }, [isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent data-testid="dialog-family-messenger">
        <DialogHeader>
          <DialogTitle>Start a Conversation</DialogTitle>
          <DialogDescription>
            Select who you want to message with
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Conversation Title */}
          <div>
            <label className="text-sm font-medium mb-2 block">
              Conversation Title
            </label>
            <Input
              placeholder="e.g., Reading Progress Discussion"
              value={messageTitle}
              onChange={(e) => setMessageTitle(e.target.value)}
              data-testid="input-conversation-title"
            />
          </div>

          {/* Participant Selection */}
          <div>
            <label className="text-sm font-medium mb-2 block">
              {user?.userType === "Family/Team Account" ? "Select Children" : "Parent"}
            </label>
            <div className="space-y-2 max-h-64 overflow-y-auto border rounded-md p-3">
              {availableUsers.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {user?.userType === "Family/Team Account"
                    ? "No child accounts found"
                    : "No parent account found"}
                </p>
              ) : (
                availableUsers.map((participant) => (
                  <div key={participant.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`participant-${participant.id}`}
                      checked={selectedParticipants.includes(participant.id)}
                      onCheckedChange={() => handleToggleParticipant(participant.id)}
                      data-testid={`checkbox-participant-${participant.id}`}
                    />
                    <label
                      htmlFor={`participant-${participant.id}`}
                      className="text-sm cursor-pointer flex-1"
                    >
                      {participant.firstName || participant.email}
                    </label>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 justify-end pt-4">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              data-testid="button-cancel-messenger"
            >
              Cancel
            </Button>
            <Button
              onClick={() => createConversationMutation.mutate()}
              disabled={createConversationMutation.isPending || selectedParticipants.length === 0}
              data-testid="button-create-conversation"
            >
              {createConversationMutation.isPending ? "Creating..." : "Create Conversation"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
