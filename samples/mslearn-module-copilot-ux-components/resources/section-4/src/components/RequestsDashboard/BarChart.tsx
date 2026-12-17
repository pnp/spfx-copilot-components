import * as React from 'react';
import { tokens } from '@fluentui/react-components';
import { ResponsiveContainer, VerticalStackedBarChart, type VerticalStackedChartProps } from '@fluentui/react-charts';

import { STATUSES, type Status } from '../../models/IItRequest';
import { STATUS_LABELS, type IChartRow } from './dashboardData';

export interface IBarChartProps {
  rows: IChartRow[];
  // Draw only the Open (Pending) segment.
  openOnly: boolean;
  // Taller chart for full screen.
  large?: boolean;
}

// One color per status, from the Fluent theme tokens, so the chart
// follows the light and dark themes.
const STATUS_COLORS: Record<Status, string> = {
  Pending: tokens.colorPaletteMarigoldBackground3,
  Approved: tokens.colorPaletteGreenBackground3,
  Declined: tokens.colorPaletteRedBackground3
};

// A stacked bar chart from Fluent UI charts: one bar per group key, one
// segment per status. The chart draws the legend, the totals, and a
// tooltip for each segment.
//
// Fluent charts size themselves to their parent element. The Copilot
// iframe sizes itself to its content, so the parent needs a fixed height,
// or the chart and the iframe keep resizing each other. ResponsiveContainer
// gives the chart a fixed height and follows the width.
export default function BarChart(props: IBarChartProps): React.ReactElement {
  const statuses = props.openOnly ? (['Pending'] as Status[]) : [...STATUSES];

  const data: VerticalStackedChartProps[] = props.rows.map(row => ({
    xAxisPoint: row.key,
    chartData: statuses.map(status => ({
      legend: STATUS_LABELS[status],
      data: row.counts[status],
      color: STATUS_COLORS[status]
    }))
  }));

  return (
    <ResponsiveContainer height={props.large ? 400 : 260}>
      <VerticalStackedBarChart data={data} barWidth="auto" />
    </ResponsiveContainer>
  );
}
