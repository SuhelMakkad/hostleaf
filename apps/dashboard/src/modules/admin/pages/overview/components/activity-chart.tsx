'use client';

import { Card, CardDescription, CardHeader, CardTitle } from '@workspace/ui/components/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@workspace/ui/components/chart';
import { Skeleton } from '@workspace/ui/components/skeleton';
import { Area, AreaChart, CartesianGrid, XAxis } from 'recharts';
import { useMemo } from 'react';
import type { DailyCount } from '@/server/features/admin';

const chartConfig = { count: { label: 'Count' } } satisfies ChartConfig;

/** Local YYYY-MM-DD for a date (matches the server's day keys). */
function toKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

/**
 * Expand the server's sparse `{day, count}[]` (days with no activity are
 * omitted) into a continuous series of the last `days` days, zero-filling gaps
 * so the x-axis is evenly spaced.
 */
function fillSeries(data: DailyCount[], days: number): { day: string; count: number }[] {
  const byDay = new Map(data.map((d) => [d.day, d.count]));
  const out: { day: string; count: number }[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    const key = toKey(date);
    out.push({ day: key, count: byDay.get(key) ?? 0 });
  }
  return out;
}

/** A single daily-activity area chart inside a card. */
export function ActivityChart({
  title,
  description,
  color,
  days,
  data,
  isLoading,
}: {
  title: string;
  description: string;
  color: string;
  days: number;
  data: DailyCount[] | undefined;
  isLoading: boolean;
}) {
  const series = useMemo(() => fillSeries(data ?? [], days), [data, days]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <div className="px-4">
        {isLoading ? (
          <Skeleton className="aspect-video w-full" />
        ) : (
          <ChartContainer config={chartConfig} className="w-full">
            <AreaChart data={series} margin={{ left: 4, right: 4, top: 4 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={24}
                tickFormatter={(value: string) => value.slice(5)}
              />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Area
                dataKey="count"
                type="monotone"
                fill={color}
                fillOpacity={0.15}
                stroke={color}
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </div>
    </Card>
  );
}
