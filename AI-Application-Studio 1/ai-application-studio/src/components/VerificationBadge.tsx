import { CheckCircle2, AlertTriangle, UserCheck, HelpCircle, ShieldAlert } from "lucide-react";
import type { ProductCategory, VerificationStatus } from "@/lib/api/types";

const STATUS_CONFIG: Record<
  VerificationStatus,
  { label: string; className: string; Icon: typeof CheckCircle2 }
> = {
  verified: {
    label: "Verified",
    className: "bg-verified text-verified-foreground border-verified-foreground/15",
    Icon: CheckCircle2,
  },
  partially_verified: {
    label: "Partially verified",
    className: "bg-partial text-partial-foreground border-partial-foreground/20",
    Icon: AlertTriangle,
  },
  user_entered: {
    label: "User-entered",
    className: "bg-user-entered text-user-entered-foreground border-user-entered-foreground/20",
    Icon: UserCheck,
  },
  unknown: {
    label: "Unknown",
    className: "bg-unknown text-unknown-foreground border-border",
    Icon: HelpCircle,
  },
};

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const { label, className, Icon } = STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      {label}
    </span>
  );
}

const CATEGORY_LABELS: Record<ProductCategory, string> = {
  food: "Packaged Food",
  supplement: "Supplement",
  cosmetic: "Cosmetic",
  household: "Household",
  medicine: "Medicine (Gated)",
};

export function CategoryBadge({ category }: { category: ProductCategory }) {
  const isGated = category === "medicine";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${
        isGated
          ? "border-destructive/30 bg-destructive/10 text-destructive"
          : "border-border bg-secondary text-secondary-foreground"
      }`}
    >
      {isGated && <ShieldAlert className="h-3 w-3 shrink-0" />}
      {CATEGORY_LABELS[category]}
    </span>
  );
}