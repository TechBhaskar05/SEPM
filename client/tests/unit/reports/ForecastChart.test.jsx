import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ForecastChart from '../../../src/components/reports/ForecastChart.jsx';
import {
  buildForecastSeries,
  softenColor,
} from '../../../src/utils/forecastChart.js';

describe('ForecastChart helpers', () => {
  it('marks exactly the final, forecast point as projected', () => {
    const series = buildForecastSeries(
      [
        { period: '2026-08', amount: 10000 },
        { period: '2026-09', amount: 20000 },
      ],
      { period: '2026-10', amount: 21667 },
    );

    expect(series).toHaveLength(3);
    expect(series[0].isProjected).toBe(false);
    expect(series[1].isProjected).toBe(false);
    expect(series[2]).toMatchObject({
      period: '2026-10',
      amount: 21667,
      isProjected: true,
    });
  });

  it('lightens and desaturates the category colour for the forecast bar', () => {
    // Amber #F59E0B mixed 62% toward white.
    expect(softenColor('#F59E0B')).toBe('#FBDAA2');
    expect(softenColor('#F59E0B')).not.toBe('#F59E0B');
  });

  it('leaves an unrecognised colour untouched', () => {
    expect(softenColor('not-a-colour')).toBe('not-a-colour');
  });

  it('renders a labelled chart for the category', () => {
    render(
      <ForecastChart
        categoryName="Food & Dining"
        history={[{ period: '2026-09', amount: 20000 }]}
        forecast={{ period: '2026-10', amount: 21667 }}
      />,
    );

    expect(
      screen.getByRole('img', {
        name: /monthly spend for food & dining/i,
      }),
    ).toBeInTheDocument();
  });
});
