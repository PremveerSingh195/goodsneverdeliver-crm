import Link from "next/link";
import { Store } from "lucide-react";
import { ROUTES } from "@/constants/routes";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background flex flex-col justify-center py-10 px-4">
      <div className="mx-auto w-full max-w-md space-y-6">
        <Link
          href={ROUTES.home}
          className="flex items-center justify-center gap-2.5"
        >
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Store className="size-4" />
          </div>
          <span className="text-base font-semibold tracking-tight">
            MerchantOps CRM
          </span>
        </Link>

        {children}

        <p className="text-center text-xs text-muted-foreground">
          Want to sell on the marketplace?{" "}
          <Link
            href={ROUTES.becomeASeller}
            className="font-medium text-foreground underline underline-offset-4"
          >
            Submit a seller application
          </Link>
        </p>
      </div>
    </div>
  );
}
