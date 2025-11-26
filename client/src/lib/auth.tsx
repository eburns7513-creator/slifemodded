import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { apiRequest, queryClient } from "./queryClient";

interface User {
  id: string;
  email: string;
  isAdmin: boolean;
  userType: string;
  bookCreatorEnabled: boolean;
  purchasesEnabled?: boolean;
  parentUserId?: string | null;
  classroomAccountId?: string | null;
  activeParentContext?: string | null; // "family" | "classroom"
  firstName?: string | null;
  lastName?: string | null;
  pseudonym?: string | null;
  copyrightInfo?: string | null;
  preferredLanguage?: string | null;
}

interface ParentOption {
  id: string;
  type: "family" | "classroom";
  email: string;
}

interface LoginResult {
  user?: User;
  requiresParentSelection?: boolean;
  parentOptions?: ParentOption[];
  tempToken?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  selectParentContext: (tempToken: string, parentType: "family" | "classroom") => Promise<void>;
  register: (email: string, password: string, userType: string, preferredLanguage?: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: { firstName?: string; lastName?: string; pseudonym?: string; copyrightInfo?: string; preferredLanguage?: string }) => Promise<void>;
  switchParentContext: (parentType: "family" | "classroom") => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  async function checkAuth() {
    try {
      const response = await fetch("/api/auth/me");
      if (response.ok) {
        const data = await response.json();
        setUser(data);
      } else {
        setUser(null);
      }
    } catch (error) {
      console.error("Auth check failed:", error);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  async function login(email: string, password: string): Promise<LoginResult> {
    const data = await apiRequest("POST", "/api/auth/login", { email, password });
    
    // Check if parent selection is required (child with both family and classroom account)
    if (data.requiresParentSelection) {
      return {
        requiresParentSelection: true,
        parentOptions: data.parentOptions,
        tempToken: data.tempToken
      };
    }
    
    setUser(data);
    // Invalidate and refetch books after login to show user's books
    queryClient.invalidateQueries({ queryKey: ["/api/books"] });
    queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
    return { user: data };
  }

  async function selectParentContext(tempToken: string, parentType: "family" | "classroom") {
    const data = await apiRequest("POST", "/api/auth/select-parent-context", { tempToken, parentType });
    setUser(data);
    queryClient.invalidateQueries({ queryKey: ["/api/books"] });
    queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
  }

  async function switchParentContext(parentType: "family" | "classroom") {
    const data = await apiRequest("POST", "/api/auth/switch-parent-context", { parentType });
    setUser(data);
    queryClient.invalidateQueries({ queryKey: ["/api/books"] });
    queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
  }

  async function register(email: string, password: string, userType: string, preferredLanguage?: string) {
    const data = await apiRequest("POST", "/api/auth/register", { email, password, userType, preferredLanguage });
    setUser(data);
    // Invalidate and refetch books after registration
    queryClient.invalidateQueries({ queryKey: ["/api/books"] });
    queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
  }

  async function logout() {
    await apiRequest("POST", "/api/auth/logout");
    setUser(null);
    // Invalidate and refetch books after logout to show only public books
    queryClient.invalidateQueries({ queryKey: ["/api/books"] });
    queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
  }

  async function updateProfile(data: { firstName?: string; lastName?: string; pseudonym?: string; copyrightInfo?: string; preferredLanguage?: string }) {
    const updatedUser = await apiRequest("PATCH", "/api/auth/profile", data);
    setUser(updatedUser);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, selectParentContext, register, logout, updateProfile, switchParentContext }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
