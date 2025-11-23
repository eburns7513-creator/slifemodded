import { useState, useEffect, useRef } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus } from "lucide-react";

interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  userType?: string;
}

interface Conversation {
  id: string;
  title?: string;
  creatorId: string;
  createdAt: string;
  hasUnreadMessages?: boolean;
  participants?: Array<{
    id: string;
    firstName?: string;
    lastName?: string;
    email: string;
  }>;
}

interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  createdAt: string;
  sender?: {
    id: string;
    firstName?: string;
    lastName?: string;
    email: string;
  };
}

interface FamilyMessengerProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FamilyMessenger({ isOpen, onOpenChange }: FamilyMessengerProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  
  // View state
  const [view, setView] = useState<"list" | "create" | "detail">("list");
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  
  // Create conversation state
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
  const [messageTitle, setMessageTitle] = useState("");
  
  // Send message state
  const [messageContent, setMessageContent] = useState("");

  // Ref for auto-scrolling to bottom
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch conversations list
  const { data: conversations = [], isLoading: isLoadingConversations } = useQuery<Conversation[]>({
    queryKey: ["/api/messages/conversations"],
    enabled: isOpen && view === "list",
    refetchInterval: 5000,
  });

  // Fetch messages in selected conversation
  const { data: messages = [], isLoading: isLoadingMessages } = useQuery<Message[]>({
    queryKey: ["/api/messages/conversations", selectedConversation?.id, "messages"],
    enabled: view === "detail" && !!selectedConversation,
    refetchInterval: 5000,
  });

  // Fetch child accounts for parent users
  const { data: childAccounts = [] } = useQuery<User[]>({
    queryKey: ["/api/family/children"],
    enabled: user?.userType === "Family/Team Account" && view === "create",
  });

  // Fetch parent user for child accounts
  const { data: parentUser } = useQuery<User>({
    queryKey: ["/api/family/parent"],
    enabled: user?.userType !== "Family/Team Account" && view === "create",
  });

  // Fetch sibling accounts for child users
  const { data: siblingAccounts = [] } = useQuery<User[]>({
    queryKey: ["/api/siblings"],
    enabled: user?.userType !== "Family/Team Account" && view === "create",
  });

  // Get available users to message with
  const availableUsers = user?.userType === "Family/Team Account" 
    ? childAccounts 
    : parentUser 
      ? [parentUser, ...siblingAccounts]
      : [];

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
      setView("list");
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

  const sendMessageMutation = useMutation({
    mutationFn: async () => {
      if (!messageContent.trim() || !selectedConversation) {
        throw new Error("Message cannot be empty");
      }
      return apiRequest("POST", "/api/messages/send", {
        conversationId: selectedConversation.id,
        content: messageContent,
      });
    },
    onSuccess: () => {
      setMessageContent("");
      queryClient.invalidateQueries({ queryKey: ["/api/messages/conversations", selectedConversation?.id, "messages"] });
    },
    onError: (error: Error) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to send message", 
        variant: "destructive" 
      });
    },
  });

  const markMessagesAsReadMutation = useMutation({
    mutationFn: async (conversationId: string) => {
      return apiRequest("POST", `/api/messages/conversations/${conversationId}/mark-read`, {});
    },
    onSuccess: () => {
      // Invalidate unread count and conversations list
      queryClient.invalidateQueries({ queryKey: ["/api/messages/unread-count"] });
      queryClient.invalidateQueries({ queryKey: ["/api/messages/conversations"] });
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
      setView("list");
      setSelectedConversation(null);
      setSelectedParticipants([]);
      setMessageTitle("");
      setMessageContent("");
    }
  }, [isOpen]);

  // Mark messages as read when opening a conversation
  useEffect(() => {
    if (view === "detail" && selectedConversation) {
      markMessagesAsReadMutation.mutate(selectedConversation.id);
    }
  }, [view, selectedConversation?.id]);

  // Auto-scroll to bottom when messages load or change
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col max-h-[90vh] [&>button]:hidden" data-testid="dialog-family-messenger">
        {/* Header with dynamic title and Start Conversation button */}
        <DialogHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div className="flex-1">
            <DialogTitle data-testid="text-dialog-title">
              {view === "list" && "Messages"}
              {view === "create" && "Start a Conversation"}
              {view === "detail" && selectedConversation?.title}
            </DialogTitle>
            <DialogDescription>
              {view === "list" && "Select a conversation to view messages"}
              {view === "create" && "Select who you want to message with"}
              {view === "detail" && "Send and receive messages"}
            </DialogDescription>
          </div>
          {view !== "create" && (
            <Button
              size="icon"
              variant="outline"
              onClick={() => setView("create")}
              data-testid="button-start-conversation"
            >
              <Plus className="h-4 w-4" />
            </Button>
          )}
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col">
          {/* Conversations List View */}
          {view === "list" && (
            <div className="space-y-2">
              {isLoadingConversations ? (
                <p className="text-sm text-muted-foreground">Loading conversations...</p>
              ) : conversations.length === 0 ? (
                <p className="text-sm text-muted-foreground">No conversations yet. Start one!</p>
              ) : (
                <ScrollArea className="h-96 pr-4">
                  <div className="space-y-2">
                    {conversations.map((conversation) => (
                      <Button
                        key={conversation.id}
                        className={`w-full justify-start text-left ${conversation.hasUnreadMessages ? 'bg-primary text-white hover:bg-primary/90' : 'bg-white dark:bg-slate-950 border'}`}
                        variant={conversation.hasUnreadMessages ? "default" : "outline"}
                        onClick={() => {
                          setSelectedConversation(conversation);
                          setView("detail");
                        }}
                        data-testid={`button-conversation-${conversation.id}`}
                      >
                        <div className="flex flex-col flex-1">
                          <span className="font-medium">{conversation.title || "Untitled"}</span>
                          <span className={`text-xs ${conversation.hasUnreadMessages ? 'text-white/80' : 'text-muted-foreground'}`}>
                            {new Date(conversation.createdAt).toLocaleDateString()}
                          </span>
                          {conversation.participants && conversation.participants.length > 0 && (
                            <span className={`text-xs mt-1 ${conversation.hasUnreadMessages ? 'text-white/70' : 'text-muted-foreground'}`}>
                              {conversation.participants
                                .map((p) => p.firstName && p.lastName ? `${p.firstName} ${p.lastName}` : p.email.split("@")[0])
                                .join(", ")}
                            </span>
                          )}
                        </div>
                      </Button>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>
          )}

          {/* Create Conversation View */}
          {view === "create" && (
            <div className="space-y-4 overflow-y-auto max-h-96">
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
                  {user?.userType === "Family/Team Account" ? "Select Children" : "Select Recipients"}
                </label>
                <div className="space-y-2 border rounded-md p-3 max-h-48 overflow-y-auto">
                  {availableUsers.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {user?.userType === "Family/Team Account"
                        ? "No child accounts found"
                        : "No recipients available"}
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
            </div>
          )}

          {/* Message Detail View */}
          {view === "detail" && selectedConversation && (
            <div className="flex flex-col h-full gap-4 overflow-hidden">
              {/* Messages Display */}
              <ScrollArea className="flex-1 border rounded-md p-4 min-h-0 overflow-y-auto">
                {isLoadingMessages ? (
                  <p className="text-sm text-muted-foreground">Loading messages...</p>
                ) : messages.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No messages yet. Start the conversation!</p>
                ) : (
                  <div className="space-y-3 pr-4">
                    {messages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex ${message.senderId === user?.id ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-xs rounded-lg px-3 py-2 ${
                            message.senderId === user?.id
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted"
                          }`}
                          data-testid={`text-message-${message.id}`}
                        >
                          <p className="text-sm break-words">{message.content}</p>
                          <span className="text-xs opacity-70 block mt-1">
                            {new Date(message.createdAt).toLocaleString([], { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {message.senderId !== user?.id && message.sender && (
                            <p className="text-xs font-semibold mt-1">
                              {message.sender.firstName && message.sender.lastName
                                ? `${message.sender.firstName} ${message.sender.lastName}`
                                : message.sender.email}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </ScrollArea>

              {/* Message Input */}
              <div className="flex gap-2 flex-shrink-0">
                <Textarea
                  placeholder="Type a message..."
                  value={messageContent}
                  onChange={(e) => setMessageContent(e.target.value)}
                  className="flex-1 min-h-12 max-h-24 resize-none focus-visible:ring-0"
                  data-testid="textarea-message-input"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && e.ctrlKey) {
                      sendMessageMutation.mutate();
                    }
                  }}
                />
                <Button
                  onClick={() => sendMessageMutation.mutate()}
                  disabled={sendMessageMutation.isPending || !messageContent.trim()}
                  data-testid="button-send-message"
                >
                  {sendMessageMutation.isPending ? "Sending..." : "Send"}
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons Footer */}
        <div className="flex gap-2 justify-between pt-4 border-t">
          {/* Left side: Back button (hidden on list view) */}
          {view !== "list" && (
            <Button
              variant="outline"
              onClick={() => {
                if (view === "create") {
                  setView("list");
                } else if (view === "detail") {
                  setView("list");
                }
              }}
              data-testid="button-back"
            >
              Back
            </Button>
          )}
          {view === "list" && <div />}

          {/* Right side: Create/Close buttons */}
          <div className="flex gap-2">
            {view === "create" && (
              <Button
                onClick={() => createConversationMutation.mutate()}
                disabled={createConversationMutation.isPending || selectedParticipants.length === 0}
                data-testid="button-create-conversation"
              >
                {createConversationMutation.isPending ? "Creating..." : "Create Conversation"}
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              data-testid="button-close-messenger"
            >
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
