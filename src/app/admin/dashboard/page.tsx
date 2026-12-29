import Link from "next/link";
import {
  Users,
  FileClock,
  UserCheck,
  UserX,
  PauseCircle,
  Ban,
  Package,
  Clock4,
  TrendingUp,
  RotateCcw,
  Receipt,
  IndianRupee,
} from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { formatCurrency } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { adminService } from "@/services/admin.service";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { MetricCard } from "@/components/common/metric-card";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const data = await adminService.getDashboardSummary();
  const m = data.metrics;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Breadcrumbs items={[{ label: "Admin" }, { label: "Overview" }]} />
          <h1 className="text-2xl font-semibold tracking-tight">
            Platform Administration Overview
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={ROUTES.adminApplications}>
              Review Applications ({m.pendingApplications})
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link href={ROUTES.adminProducts}>
              Moderate Products ({m.pendingProductApprovals})
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total Sellers"
          value={m.totalSellers}
          icon={Users}
        />
        <MetricCard
          title="Pending Applications"
          value={m.pendingApplications}
          icon={FileClock}
          tone={m.pendingApplications > 0 ? "warning" : "default"}
        />
        <MetricCard
          title="Approved Sellers"
          value={m.approvedSellers}
          icon={UserCheck}
          tone="success"
        />
        <MetricCard
          title="Rejected Applications"
          value={m.rejectedApplications}
          icon={UserX}
        />
        <MetricCard
          title="Suspended Sellers"
          value={m.suspendedSellers}
          icon={PauseCircle}
          tone={m.suspendedSellers > 0 ? "warning" : "default"}
        />
        <MetricCard
          title="Banned Sellers"
          value={m.bannedSellers}
          icon={Ban}
          tone={m.bannedSellers > 0 ? "danger" : "default"}
        />
        <MetricCard
          title="Total Seller Products"
          value={m.totalSellerProducts}
          icon={Package}
        />
        <MetricCard
          title="Pending Product Approvals"
          value={m.pendingProductApprovals}
          icon={Clock4}
          tone={m.pendingProductApprovals > 0 ? "warning" : "default"}
        />
        <MetricCard
          title="Total Seller Sales"
          value={formatCurrency(m.totalSellerSales)}
          icon={TrendingUp}
        />
        <MetricCard
          title="Total Returns"
          value={m.totalReturns}
          icon={RotateCcw}
        />
        <MetricCard
          title="Total Refunds"
          value={m.totalRefunds}
          icon={Receipt}
        />
        <MetricCard
          title="Platform Revenue"
          value={formatCurrency(m.platformRevenue)}
          subtitle="Earned platform commission"
          icon={IndianRupee}
          tone="success"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle>Recent Seller Applications</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href={ROUTES.adminApplications}>View all</Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ref</TableHead>
                  <TableHead>Store</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentApplications.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="text-center text-muted-foreground py-8"
                    >
                      No seller applications submitted yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.recentApplications.map((app) => (
                    <TableRow key={app.id}>
                      <TableCell className="font-mono text-xs">
                        {app.applicationNumber}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium">{app.storeName}</p>
                        <p className="text-xs text-muted-foreground">
                          {app.email}
                        </p>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={app.status} />
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDate(app.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle>Recent Seller Accounts</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href={ROUTES.adminSellers}>View all</Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Seller</TableHead>
                  <TableHead>Store</TableHead>
                  <TableHead>Products</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentSellers.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="text-center text-muted-foreground py-8"
                    >
                      No seller accounts yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.recentSellers.map((seller) => (
                    <TableRow key={seller.id}>
                      <TableCell>
                        <Link
                          href={ROUTES.adminSellerDetail(seller.id)}
                          className="font-medium hover:underline"
                        >
                          {seller.name}
                        </Link>
                        <p className="text-xs text-muted-foreground font-mono">
                          {seller.sellerCode}
                        </p>
                      </TableCell>
                      <TableCell>{seller.storeName}</TableCell>
                      <TableCell>{seller.totalProducts}</TableCell>
                      <TableCell>
                        <StatusBadge status={seller.status} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
