import { getDashboardData, parseRange } from "@/actions/get-dashboard-data";
import { KpiStrip } from "@/components/dashboard/kpi-strip";
import { Panel } from "@/components/dashboard/panel";
import { PaymentOutcomes } from "@/components/dashboard/payment-outcomes";
import { RangePicker } from "@/components/dashboard/range-picker";
import { RankedBars } from "@/components/dashboard/ranked-bars";
import { RecentOrders } from "@/components/dashboard/recent-orders";
import { RevenueChart } from "@/components/dashboard/revenue-chart";
import { getStoreTemplate } from "@/lib/store-template";

export const dynamic = "force-dynamic";

interface DashboardPageProps {
  params: { storeId: string };
  searchParams: { range?: string | string[] };
}

const DashboardPage = async ({ params, searchParams }: DashboardPageProps) => {
  const range = parseRange(searchParams?.range);
  const [data, template] = await Promise.all([getDashboardData(params.storeId, range), getStoreTemplate(params.storeId)]);

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.rangeLabel}, {data.periodLabel}. Changes compare with the period before.
          </p>
        </div>
        <RangePicker storeId={params.storeId} value={range} />
      </div>

      <KpiStrip kpis={data.kpis} />

      <Panel title="Revenue over time" description="Paid orders only, in Nairobi time">
        <RevenueChart data={data.series} unit={data.seriesUnit} previousPeriodLabel={data.previousPeriodLabel} />
      </Panel>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title={`Revenue by ${template.words.group}`} description="Each order's value split across its items">
          <RankedBars
            rows={data.byCategory.map((c) => ({ key: c.name, ...c }))}
            emptyText={`No ${template.words.group} sales in this period.`}
          />
        </Panel>
        <Panel title="M-Pesa checkout outcomes" description="Every payment prompt sent in this period">
          <PaymentOutcomes
            outcomes={data.outcomes}
            total={data.attemptCount}
            failureReasons={data.failureReasons}
          />
        </Panel>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Top products" description="By revenue in this period">
          <RankedBars
            rows={data.topProducts.map((p) => ({ key: p.id, ...p }))}
            emptyText="No products sold in this period."
          />
        </Panel>
        <Panel title="Latest orders" description="Across all time, newest first">
          <RecentOrders orders={data.recentOrders} storeId={params.storeId} />
        </Panel>
      </div>

      <Panel title="Most saved" description={`${template.words.items[0].toUpperCase()}${template.words.items.slice(1)} shoppers have saved right now, with what is in stock`}>
        <RankedBars
          rows={data.mostSaved.map((p) => ({ key: p.id, name: p.name, revenue: p.saves, units: p.inStock }))}
          emptyText={`No saved ${template.words.items} yet.`}
          unitLabel="in stock"
          valueKind="count"
          countLabel="saved"
        />
      </Panel>
    </div>
  );
};

export default DashboardPage;
