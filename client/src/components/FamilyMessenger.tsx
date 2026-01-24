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
import { Plus, Trash2, X } from "lucide-react";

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

interface Kudo {
  id: string;
  itemName: string;
  imageUrl: string;
  childUserId: string;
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

  // Kudos state
  const [isKudosModalOpen, setIsKudosModalOpen] = useState(false);
  const [selectedChildId, setSelectedChildId] = useState<string>("");
  const [selectedKudoId, setSelectedKudoId] = useState<string>("");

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

  // Fetch kudos for selected child
  const { data: kudos = [] } = useQuery<Kudo[]>({
    queryKey: ["/api/kudos/parent", selectedChildId],
    enabled: !!selectedChildId && isKudosModalOpen,
  });

  // Get available users to message with
  const availableUsers = user?.userType === "Family/Team Account" 
    ? childAccounts 
    : parentUser 
      ? [parentUser, ...siblingAccounts]
      : [];

  // Get conversation child participants (only children for kudos giving)
  const conversationChildParticipants = selectedConversation?.participants?.filter(
    (p) => p.id !== user?.id // Filter out current user
  ) || [];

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

  const deleteConversationMutation = useMutation({
    mutationFn: async (conversationId: string) => {
      return apiRequest("DELETE", `/api/messages/conversations/${conversationId}`, {});
    },
    onSuccess: () => {
      toast({ title: "Conversation deleted" });
      setView("list");
      setSelectedConversation(null);
      queryClient.invalidateQueries({ queryKey: ["/api/messages/conversations"] });
    },
    onError: (error: Error) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to delete conversation", 
        variant: "destructive" 
      });
    },
  });

  const clearConversationMutation = useMutation({
    mutationFn: async (conversationId: string) => {
      return apiRequest("POST", `/api/messages/conversations/${conversationId}/clear`, {});
    },
    onSuccess: () => {
      toast({ title: "Conversation cleared from your list" });
      setView("list");
      setSelectedConversation(null);
      queryClient.invalidateQueries({ queryKey: ["/api/messages/conversations"] });
    },
    onError: (error: Error) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to clear conversation", 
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

  const handleSendKudo = async (childId: string, kudoId: string, kudo: Kudo) => {
    if (!selectedConversation) return;

    // Send kudos as a message with format: [KUDOS]itemName|imageUrl|childId
    const kudosMessageContent = `[KUDOS]${kudo.itemName}|${kudo.imageUrl}|${childId}`;
    
    try {
      // First, record the kudos in the database
      await apiRequest("POST", "/api/kudos/give", {
        childUserId: childId,
        kudoId: kudoId,
      });
      
      // Then, send the visual kudos message
      await apiRequest("POST", "/api/messages/send", {
        conversationId: selectedConversation.id,
        content: kudosMessageContent,
      });
      
      toast({
        title: "Success",
        description: `Kudos sent to the conversation!`,
      });
      
      setIsKudosModalOpen(false);
      setSelectedChildId("");
      setSelectedKudoId("");
      
      // Refetch both kudos and messages queries to ensure fresh data
      await queryClient.refetchQueries({ queryKey: ["/api/kudos/received"] });
      await queryClient.refetchQueries({ queryKey: ["/api/messages/conversations", selectedConversation.id, "messages"] });
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to send kudos",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    if (!isOpen) {
      setView("list");
      setSelectedConversation(null);
      setSelectedParticipants([]);
      setMessageTitle("");
      setMessageContent("");
      setIsKudosModalOpen(false);
      setSelectedChildId("");
      setSelectedKudoId("");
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

  const isKudosMessage = (content: string) => content.startsWith("[KUDOS]");
  const parseKudosMessage = (content: string) => {
    const parts = content.replace("[KUDOS]", "").split("|");
    return {
      itemName: parts[0],
      imageUrl: parts[1],
      childId: parts[2],
    };
  };

  const getChildName = (childId: string) => {
    const child = conversationChildParticipants.find((c) => c.id === childId);
    if (!child) return "Unknown";
    return child.firstName && child.lastName
      ? `${child.firstName} ${child.lastName}`
      : child.email.split("@")[0];
  };

  const renderMessageContent = (content: string) => {
    if (isKudosMessage(content)) return null; // Handled separately in the component

    // Regex to match URLs
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = content.split(urlRegex);

    return (
      <p className="text-sm whitespace-pre-wrap break-words">
        {parts.map((part, i) => {
          if (part.match(urlRegex)) {
            return (
              <a
                key={i}
                href={part}
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-bold hover:opacity-80 break-all"
                onClick={(e) => e.stopPropagation()}
              >
                {part}
              </a>
            );
          }
          return part;
        })}
      </p>
    );
  };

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
          <div className="flex gap-1">
            {view === "detail" && user?.userType === "Family/Team Account" && conversationChildParticipants.length > 0 && (
              <Button
                size="icon"
                variant="outline"
                onClick={() => setIsKudosModalOpen(true)}
                data-testid="button-open-kudos-in-message"
                title="Send kudos"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: '20px', height: '20px' }}>
                  <circle cx="12" cy="12" r="10" />
                  <text x="12" y="12" fontSize="10" fontWeight="bold" textAnchor="middle" dominantBaseline="central" fill="currentColor">K</text>
                </svg>
              </Button>
            )}
            {view === "detail" && selectedConversation && (
              <>
                {selectedConversation.creatorId === user?.id ? (
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => deleteConversationMutation.mutate(selectedConversation.id)}
                    disabled={deleteConversationMutation.isPending}
                    data-testid="button-delete-conversation"
                    title="Delete conversation for all members"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => clearConversationMutation.mutate(selectedConversation.id)}
                    disabled={clearConversationMutation.isPending}
                    data-testid="button-clear-conversation"
                    title="Clear conversation from your list"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </>
            )}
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
          </div>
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
                      <div
                        key={conversation.id}
                        className={`flex items-center gap-2 p-3 rounded-md border group ${conversation.hasUnreadMessages ? 'bg-primary text-white' : 'bg-white dark:bg-slate-950'}`}
                      >
                        <div
                          className="flex-1 cursor-pointer"
                          onClick={() => {
                            setSelectedConversation(conversation);
                            setView("detail");
                          }}
                          data-testid={`button-conversation-${conversation.id}`}
                        >
                          <span className="font-medium block">{conversation.title || "Untitled"}</span>
                          <span className={`text-xs block ${conversation.hasUnreadMessages ? 'text-white/80' : 'text-muted-foreground'}`}>
                            {new Date(conversation.createdAt).toLocaleDateString()}
                          </span>
                          {conversation.participants && conversation.participants.length > 0 && (
                            <span className={`text-xs mt-1 block ${conversation.hasUnreadMessages ? 'text-white/70' : 'text-muted-foreground'}`}>
                              {conversation.participants
                                .map((p) => p.firstName && p.lastName ? `${p.firstName} ${p.lastName}` : p.email.split("@")[0])
                                .join(", ")}
                            </span>
                          )}
                        </div>
                        <div className="flex gap-1 flex-shrink-0">
                          {conversation.creatorId === user?.id ? (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteConversationMutation.mutate(conversation.id);
                              }}
                              disabled={deleteConversationMutation.isPending}
                              data-testid={`button-delete-conversation-list-${conversation.id}`}
                              title="Delete conversation for all members"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          ) : (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation();
                                clearConversationMutation.mutate(conversation.id);
                              }}
                              disabled={clearConversationMutation.isPending}
                              data-testid={`button-clear-conversation-list-${conversation.id}`}
                              title="Clear conversation from your list"
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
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
                        {isKudosMessage(message.content) ? (
                          <div
                            className={`max-w-xs rounded-lg p-3 ${
                              message.senderId === user?.id
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted"
                            }`}
                            data-testid={`kudo-message-${message.id}`}
                          >
                            {(() => {
                              const kudos = parseKudosMessage(message.content);
                              return (
                                <div className="space-y-2">
                                  <div className="w-24 h-24 rounded bg-white overflow-hidden">
                                    <img
                                      src={kudos.imageUrl}
                                      alt={kudos.itemName}
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                  <div>
                                    <p className="font-semibold text-sm">{kudos.itemName}</p>
                                    {message.senderId !== user?.id && message.sender && (
                                      <p className="text-xs opacity-70 mt-1">
                                        from {message.sender.firstName && message.sender.lastName
                                          ? `${message.sender.firstName} ${message.sender.lastName}`
                                          : message.sender.email}
                                      </p>
                                    )}
                                  </div>
                                  <span className="text-xs opacity-70 block">
                                    {new Date(message.createdAt).toLocaleString([], { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </div>
                              );
                            })()}
                          </div>
                        ) : (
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
                        )}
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

        {/* Kudos Modal */}
        <Dialog open={isKudosModalOpen} onOpenChange={setIsKudosModalOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Send Kudos in Conversation</DialogTitle>
              <DialogDescription>
                Select a child and choose kudos to send
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Select Child</label>
                <select
                  value={selectedChildId}
                  onChange={(e) => {
                    setSelectedChildId(e.target.value);
                    setSelectedKudoId("");
                  }}
                  className="w-full p-2 border rounded-md text-sm"
                  data-testid="select-child-for-message-kudo"
                >
                  <option value="">Choose a child</option>
                  {conversationChildParticipants.map((child) => (
                    <option key={child.id} value={child.id}>
                      {getChildName(child.id)}
                    </option>
                  ))}
                </select>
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
                            data-testid={`kudo-option-message-${kudo.id}`}
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded bg-muted overflow-hidden flex-shrink-0">
                                <img
                                  src={kudo.imageUrl}
                                  alt={kudo.itemName}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <p className="font-medium text-sm">{kudo.itemName}</p>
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
                  onClick={() => setIsKudosModalOpen(false)}
                  data-testid="button-cancel-message-kudo"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    const selected = kudos.find((k) => k.id === selectedKudoId);
                    if (selected) {
                      handleSendKudo(selectedChildId, selectedKudoId, selected);
                    }
                  }}
                  disabled={!selectedChildId || !selectedKudoId}
                  data-testid="button-send-kudo-in-message"
                >
                  Send Kudos
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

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
