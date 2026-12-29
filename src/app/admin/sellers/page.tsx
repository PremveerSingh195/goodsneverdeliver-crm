import type { Metadata } from "next";
import Link from "next/link";
import type { SellerAccountStatus } from "@/generated/prisma/client";
import { ROUTES } from "@/constants/routes";
import { formatCurrency } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { adminService } from "@/services/admin.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/primitives";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Manage Sellers",
};

export const dynamic = "force-dynamic";

export default async function AdminSellersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; search?: string }>;
}) {
  const sp = await searchParams;
  const status =
    sp.status && ["PENDING", "ACTIVE", "SUSPENDED", "BANNED"].includes(sp.status)
      ? (sp.status as SellerAccountStatus)
      : undefined;

  const data = await adminService.listSellers({
    status,
    search: sp.search,
    page: 1,
    limit: 50,
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Breadcrumbs
          items={[
            { label: "Admin", href: ROUTES.adminDashboard },
            { label: "Sellers" },
          ]}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          Seller Accounts
        </h1>
        <p className="text-sm text-muted-foreground">
          Monitor seller verification status, product counts, sales volume, and
          account lifecycle controls.
        </p>
      </div>

      <Card>
        <CardContent className="p-4">
          <form method="GET" className="flex flex-wrap items-center gap-3">
            <Input
              name="search"
              defaultValue={sp.search ?? ""}
              placeholder="Search seller code, name, email, or store..."
              className="flex-1 min-w-[220px]"
            />
            <SelectNative
              name="status"
              defaultValue={sp.status ?? ""}
              className="w-44"
            >
              <option value="">All Account Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="BANNED">Banned</option>
            </SelectNative>
            <Button type="submit" variant="secondary">
              Filter
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Seller ID</TableHead>
                <TableHead>Seller Name</TableHead>
                <TableHead>Store Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Registered</TableHead>
                <TableHead>Verification</TableHead>
                <TableHead>Account Status</TableHead>
                <TableHead>Products</TableHead>
                <TableHead>Total Sales</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.sellers.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={10}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No seller accounts found.
                  </TableCell>
                </TableRow>
              ) : (
                data.sellers.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-xs">
                      {s.sellerCode}
                    </TableCell>
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell>{s.storeName}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {s.email}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(s.createdAt)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={s.verificationStatus} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={s.status} />
                    </TableCell>
                    <TableCell>{s.totalProducts}</TableCell>
                    <TableCell>{formatCurrency(s.totalSales)}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" asChild>
                        <Link href={ROUTES.adminSellerDetail(s.id)}>Manage</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
