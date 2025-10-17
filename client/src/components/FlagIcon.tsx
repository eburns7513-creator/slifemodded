import { getFlagUrl } from "@/lib/languages";
import { useState, useEffect } from "react";
import { Globe } from "lucide-react";

interface FlagIconProps {
  countryCode: string;
  className?: string;
  size?: number;
}

export function FlagIcon({ countryCode, className = "w-5 h-4", size = 40 }: FlagIconProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [countryCode]);

  if (!countryCode || hasError) {
    return (
      <span className={`inline-flex items-center justify-center bg-muted rounded-sm ${className}`}>
        <Globe className="w-3 h-3 text-muted-foreground" />
      </span>
    );
  }

  return (
    <img
      src={getFlagUrl(countryCode, size)}
      alt={`${countryCode} flag`}
      className={`inline-block rounded-sm ${className}`}
      loading="lazy"
      onError={() => setHasError(true)}
    />
  );
}
