import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { languages } from "@/lib/languages";
import { FlagIcon } from "@/components/FlagIcon";
import { Loader2 } from "lucide-react";

export default function InviteRegister() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [inviteCode, setInviteCode] = useState<string>("");
  const [invitationEmail, setInvitationEmail] = useState<string>("");
  const [parentName, setParentName] = useState<string>("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("en");
  const [loading, setLoading] = useState(false);
  const [verifyingInvite, setVerifyingInvite] = useState(true);
  const [inviteValid, setInviteValid] = useState(false);

  useEffect(() => {
    // Get invite code from URL query parameter
    const params = new URLSearchParams(window.location.search);
    const code = params.get("invite");
    
    if (!code) {
      toast({
        title: "Invalid invitation",
        description: "No invitation code found",
        variant: "destructive",
      });
      setLocation("/register");
      return;
    }

    setInviteCode(code);
    verifyInvitation(code);
  }, []);

  async function verifyInvitation(code: string) {
    setVerifyingInvite(true);
    try {
      const response = await fetch(`/api/family/verify-invite/${code}`);
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Invalid invitation");
      }

      const data = await response.json();
      setInvitationEmail(data.email);
      setParentName(data.parentName || "a family account");
      setInviteValid(true);
    } catch (error: any) {
      toast({
        title: "Invalid invitation",
        description: error.message || "This invitation is not valid or has expired",
        variant: "destructive",
      });
      setTimeout(() => setLocation("/register"), 2000);
    } finally {
      setVerifyingInvite(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    
    if (password !== confirmPassword) {
      toast({
        title: "Passwords don't match",
        description: "Please make sure your passwords match",
        variant: "destructive",
      });
      return;
    }

    if (password.length < 6) {
      toast({
        title: "Password too short",
        description: "Password must be at least 6 characters",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/register-with-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode,
          password,
          preferredLanguage,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Registration failed");
      }

      // Registration successful, log the user in
      const loginResponse = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: invitationEmail,
          password,
        }),
      });

      if (!loginResponse.ok) {
        throw new Error("Account created but login failed. Please login manually.");
      }

      toast({
        title: "Account created!",
        description: `Welcome to ${parentName}'s family account`,
      });
      
      // Redirect to home after successful registration and login
      window.location.href = "/";
    } catch (error: any) {
      toast({
        title: "Registration failed",
        description: error.message || "Unable to create account",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  if (verifyingInvite) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
            <p className="text-muted-foreground">Verifying invitation...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!inviteValid) {
    return null; // Will redirect
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle data-testid="text-invite-register-title">Join Family Account</CardTitle>
          <CardDescription>
            You've been invited by {parentName} to join their family account on Storylife
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRegister} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                value={invitationEmail}
                disabled
                className="bg-muted cursor-not-allowed"
                data-testid="input-email"
              />
              <p className="text-xs text-muted-foreground">
                This email address was included in your invitation and cannot be changed
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                placeholder="Create a password"
                data-testid="input-password"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm Password</Label>
              <Input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
                placeholder="Confirm your password"
                data-testid="input-confirm-password"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="preferredLanguage">Preferred Language</Label>
              <Select value={preferredLanguage} onValueChange={setPreferredLanguage}>
                <SelectTrigger id="preferredLanguage" data-testid="select-preferred-language">
                  <SelectValue placeholder="Select preferred language" />
                </SelectTrigger>
                <SelectContent>
                  {languages.map((lang) => (
                    <SelectItem key={lang.code} value={lang.code} data-testid={`option-language-${lang.code}`}>
                      <span className="flex items-center gap-2">
                        <FlagIcon countryCode={lang.countryCode} />
                        <span>{lang.name}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button 
              type="submit" 
              className="w-full" 
              disabled={loading}
              data-testid="button-create-account"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating account...
                </>
              ) : (
                "Create Account"
              )}
            </Button>

            <div className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Button
                variant="link"
                className="p-0"
                onClick={() => setLocation("/login")}
                data-testid="link-login"
              >
                Login here
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
