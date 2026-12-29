"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ROUTES } from "@/constants/routes";
import { authClient } from "@/lib/auth-client";
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from "@/schemas/auth.schema";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/primitives";

function ResetPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, newPassword: "", confirmPassword: "" },
  });

  async function onSubmit(values: ResetPasswordInput) {
    const res = await authClient.resetPassword({
      token: values.token,
      newPassword: values.newPassword,
    });
    if (res.error) {
      toast.error(res.error.message ?? "Unable to reset password");
      return;
    }
    toast.success("Password updated. Please sign in.");
    router.push(ROUTES.login);
  }

  if (!token) {
    return (
      <div className="space-y-3 text-sm">
        <p className="text-destructive">
          Reset token is missing or invalid. Please request a new reset email.
        </p>
        <Button variant="outline" className="w-full" asChild>
          <Link href={ROUTES.forgotPassword}>Request new link</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <input type="hidden" {...form.register("token")} />
      <div className="space-y-1.5">
        <Label htmlFor="new-pw">New Password</Label>
        <Input
          id="new-pw"
          type="password"
          {...form.register("newPassword")}
        />
        {form.formState.errors.newPassword ? (
          <p className="text-xs text-destructive">
            {form.formState.errors.newPassword.message}
          </p>
        ) : null}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirm-pw">Confirm Password</Label>
        <Input
          id="confirm-pw"
          type="password"
          {...form.register("confirmPassword")}
        />
        {form.formState.errors.confirmPassword ? (
          <p className="text-xs text-destructive">
            {form.formState.errors.confirmPassword.message}
          </p>
        ) : null}
      </div>
      <Button
        type="submit"
        className="w-full"
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting ? "Updating..." : "Update password"}
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Choose a new password</CardTitle>
        <CardDescription>
          Set a strong password of at least 8 characters.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Suspense fallback={<Skeleton className="h-44 w-full" />}>
          <ResetPasswordInner />
        </Suspense>
      </CardContent>
    </Card>
  );
}
