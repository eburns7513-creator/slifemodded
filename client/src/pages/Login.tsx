import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Home, School } from "lucide-react";
import { SiGoogle } from "react-icons/si";

interface ParentOption {
  id: string;
  type: "family" | "classroom";
  email: string;
}

export default function Login() {
  const [, setLocation] = useLocation();
  const { login, selectParentContext } = useAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  
  // Parent selection state
  const [showParentSelection, setShowParentSelection] = useState(false);
  const [parentOptions, setParentOptions] = useState<ParentOption[]>([]);
  const [tempToken, setTempToken] = useState("");
  const [selectingParent, setSelectingParent] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await login(email, password);
      
      // Check if parent selection is required
      if (result.requiresParentSelection && result.parentOptions && result.tempToken) {
        setParentOptions(result.parentOptions);
        setTempToken(result.tempToken);
        setShowParentSelection(true);
        setLoading(false);
        return;
      }
      
      toast({
        title: "Welcome back!",
        description: "You have successfully logged in.",
      });
      setLocation("/");
    } catch (error: any) {
      toast({
        title: "Login failed",
        description: error.message || "Invalid credentials",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectParent(parentType: "family" | "classroom") {
    setSelectingParent(true);
    try {
      await selectParentContext(tempToken, parentType);
      setShowParentSelection(false);
      toast({
        title: "Welcome back!",
        description: `You're now logged in to your ${parentType === "family" ? "Family" : "Classroom"} account.`,
      });
      setLocation("/");
    } catch (error: any) {
      toast({
        title: "Selection failed",
        description: error.message || "Failed to select account",
        variant: "destructive",
      });
    } finally {
      setSelectingParent(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-4">
        <Button
          variant="ghost"
          onClick={() => setLocation("/")}
          data-testid="button-back-to-books"
          className="gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          Back To Books
        </Button>
        <Card className="w-full">
          <CardHeader>
            <CardTitle data-testid="text-login-title">Login to Storylife</CardTitle>
            <CardDescription>Enter your credentials to access Storylife</CardDescription>
          </CardHeader>
          <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <Button
              type="button"
              variant="outline"
              className="w-full gap-2"
              onClick={() => window.location.href = "/api/auth/google"}
              data-testid="button-google-login"
            >
              <SiGoogle className="w-4 h-4" />
              Continue with Google
            </Button>
            
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">Or continue with email</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                data-testid="input-email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                data-testid="input-password"
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading} data-testid="button-login">
              {loading ? "Logging in..." : "Login"}
            </Button>
            <div className="text-center text-sm text-muted-foreground">
              Don't have an account?{" "}
              <Button
                variant="ghost"
                className="p-0 h-auto"
                onClick={() => setLocation("/register")}
                data-testid="link-register"
              >
                Register here
              </Button>
            </div>
          </form>
          </CardContent>
        </Card>
      </div>

      {/* Parent Selection Dialog */}
      <Dialog open={showParentSelection} onOpenChange={setShowParentSelection}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle data-testid="text-select-account-title">Select Your Account</DialogTitle>
            <DialogDescription>
              You're connected to both a family and classroom account. Which one would you like to use?
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-4">
            {parentOptions.map((option) => (
              <Button
                key={option.id}
                variant="outline"
                className="w-full h-auto py-4 flex flex-col items-center gap-2"
                onClick={() => handleSelectParent(option.type)}
                disabled={selectingParent}
                data-testid={`button-select-${option.type}`}
              >
                {option.type === "family" ? (
                  <Home className="w-8 h-8 text-primary" />
                ) : (
                  <School className="w-8 h-8 text-blue-500" />
                )}
                <span className="text-lg font-medium">
                  {option.type === "family" ? "Family Account" : "Classroom Account"}
                </span>
                <span className="text-sm text-muted-foreground">{option.email}</span>
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
