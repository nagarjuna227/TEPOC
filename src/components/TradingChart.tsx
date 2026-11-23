import React, { useEffect, useRef, useState } from 'react';
import { createChart, IChartApi, ISeriesApi, SeriesMarker, UTCTimestamp } from 'lightweight-charts';
import { Candle, IndicatorConfig, REAExecutionPlan, TradeOrder, DetectedPattern } from '../types';
import {
  calculateEMA,
  calculateSMA,
  calculateBollingerBands,
  calculateSupertrend,
  calculateVWAP,
  executeCustomScript,
} from '../utils/indicators';

interface TradingChartProps {
  candles: Candle[];
  activeCandle: Candle | null;
  indicators: IndicatorConfig[];
  activePlan: REAExecutionPlan | null;
  orders: TradeOrder[];
  patterns: DetectedPattern[];
  chartType: 'candles' | 'line' | 'area';
  onCrosshairMove?: (price: number | null, ohlc: Candle | null) => void;
  drawingsTool: string;
}

export const TradingChart: React.FC<TradingChartProps> = ({
  candles,
  activeCandle,
  indicators,
  activePlan,
  orders,
  patterns,
  chartType,
  onCrosshairMove,
}) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<any>(null);
  const volumeSeriesRef = useRef<any>(null);
  const indicatorSeriesMap = useRef<Map<string, ISeriesApi<'Line'>>>(new Map());

  // Initialize Chart
  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: chartContainerRef.current.clientHeight,
      layout: {
        background: { color: '#131722' },
        textColor: '#787b86',
        fontSize: 12,
        fontFamily: 'Inter, sans-serif',
      },
      grid: {
        vertLines: { color: '#1e222d' },
        horzLines: { color: '#1e222d' },
      },
      crosshair: {
        mode: 1, // Magnet
        vertLine: {
          color: '#758696',
          width: 1,
          style: 3, // Dashed
          labelBackgroundColor: '#2a2e39',
        },
        horzLine: {
          color: '#758696',
          width: 1,
          style: 3,
          labelBackgroundColor: '#2a2e39',
        },
      },
      timeScale: {
        borderColor: '#2a2e39',
        timeVisible: true,
        secondsVisible: false,
      },
      rightPriceScale: {
        borderColor: '#2a2e39',
        autoScale: true,
      },
    });

    chartRef.current = chart;

    // Create main price series
    let mainSeries: any;
    if (chartType === 'candles') {
      mainSeries = chart.addCandlestickSeries({
        upColor: '#089981',
        downColor: '#f23645',
        borderVisible: false,
        wickUpColor: '#089981',
        wickDownColor: '#f23645',
      });
    } else if (chartType === 'area') {
      mainSeries = chart.addAreaSeries({
        topColor: 'rgba(41, 98, 255, 0.4)',
        bottomColor: 'rgba(41, 98, 255, 0.0)',
        lineColor: '#2962ff',
        lineWidth: 2,
      });
    } else {
      mainSeries = chart.addLineSeries({
        color: '#2962ff',
        lineWidth: 2,
      });
    }
    mainSeriesRef.current = mainSeries;

    // Create volume series
    const volumeSeries = chart.addHistogramSeries({
      color: '#26a69a',
      priceFormat: {
        type: 'volume',
      },
      priceScaleId: '', // Separate scale
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: {
        top: 0.8,
        bottom: 0,
      },
    });
    volumeSeriesRef.current = volumeSeries;

    // Crosshair listener
    chart.subscribeCrosshairMove(param => {
      if (!param.time || !param.point) {
        onCrosshairMove?.(null, null);
        return;
      }
      const price = param.seriesData.get(mainSeries) as any;
      if (price) {
        const pVal = price.close !== undefined ? price.close : price.value;
        const ohlc = price.close !== undefined ? (price as Candle) : null;
        onCrosshairMove?.(pVal, ohlc);
      }
    });

    // Resize observer
    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
          height: chartContainerRef.current.clientHeight,
        });
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
      chartRef.current = null;
      indicatorSeriesMap.current.clear();
    };
  }, [chartType]);

  // Update Data and Indicators
  useEffect(() => {
    if (!chartRef.current || !mainSeriesRef.current || !volumeSeriesRef.current || candles.length === 0) {
      return;
    }

    // Set Main Candlestick / Line data
    if (chartType === 'candles') {
      mainSeriesRef.current.setData(
        candles.map(c => ({
          time: c.time as UTCTimestamp,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }))
      );
    } else {
      mainSeriesRef.current.setData(
        candles.map(c => ({
          time: c.time as UTCTimestamp,
          value: c.close,
        }))
      );
    }

    // Set Volume data
    volumeSeriesRef.current.setData(
      candles.map(c => ({
        time: c.time as UTCTimestamp,
        value: c.volume,
        color: c.close >= c.open ? 'rgba(8, 153, 129, 0.4)' : 'rgba(242, 54, 69, 0.4)',
      }))
    );

    // Synchronize Overlay Indicators
    const mainIndicators = indicators.filter(ind => ind.enabled && ind.pane === 'main');
    const chart = chartRef.current;

    // Clean up removed indicators
    for (const [id, series] of indicatorSeriesMap.current.entries()) {
      if (!mainIndicators.find(ind => ind.id === id)) {
        chart.removeSeries(series);
        indicatorSeriesMap.current.delete(id);
      }
    }

    // Add or update active indicators
    mainIndicators.forEach(ind => {
      let series = indicatorSeriesMap.current.get(ind.id);
      if (!series) {
        series = chart.addLineSeries({
          color: ind.color,
          lineWidth: 2,
          priceLineVisible: false,
          crosshairMarkerVisible: true,
        });
        indicatorSeriesMap.current.set(ind.id, series);
      }

      // Compute indicator points
      let points: { time: UTCTimestamp; value: number }[] = [];

      if (ind.type === 'EMA') {
        const period = Number(ind.params.period) || 20;
        points = calculateEMA(candles, period).map(p => ({
          time: p.time as UTCTimestamp,
          value: p.value,
        }));
      } else if (ind.type === 'SMA') {
        const period = Number(ind.params.period) || 20;
        points = calculateSMA(candles, period).map(p => ({
          time: p.time as UTCTimestamp,
          value: p.value,
        }));
      } else if (ind.type === 'VWAP') {
        points = calculateVWAP(candles).map(p => ({
          time: p.time as UTCTimestamp,
          value: p.value,
        }));
      } else if (ind.type === 'Supertrend') {
        const period = Number(ind.params.period) || 10;
        const mult = Number(ind.params.multiplier) || 3;
        const st = calculateSupertrend(candles, period, mult);
        points = st.trend.map(p => ({
          time: p.time as UTCTimestamp,
          value: p.value,
        }));
      } else if (ind.type === 'BollingerBands') {
        const bb = calculateBollingerBands(candles, 20, 2);
        // Middle band
        points = bb.middle.map(p => ({
          time: p.time as UTCTimestamp,
          value: p.value,
        }));
      } else if (ind.type === 'Custom' && ind.customScript) {
        const res = executeCustomScript(ind.customScript, candles);
        if (res.success && res.data) {
          points = res.data.map(p => ({
            time: p.time as UTCTimestamp,
            value: p.value,
          }));
        }
      }

      if (points.length > 0) {
        series.setData(points);
      }
    });

    // Update Chart Markers (Trades & Signals)
    updateMarkers();
  }, [candles, indicators, chartType]);

  // Real-time Tick update for active candle
  useEffect(() => {
    if (!activeCandle || !mainSeriesRef.current || !volumeSeriesRef.current) return;

    if (chartType === 'candles') {
      mainSeriesRef.current.update({
        time: activeCandle.time as UTCTimestamp,
        open: activeCandle.open,
        high: activeCandle.high,
        low: activeCandle.low,
        close: activeCandle.close,
      });
    } else {
      mainSeriesRef.current.update({
        time: activeCandle.time as UTCTimestamp,
        value: activeCandle.close,
      });
    }

    volumeSeriesRef.current.update({
      time: activeCandle.time as UTCTimestamp,
      value: activeCandle.volume,
      color: activeCandle.close >= activeCandle.open ? 'rgba(8, 153, 129, 0.4)' : 'rgba(242, 54, 69, 0.4)',
    });
  }, [activeCandle]);

  const updateMarkers = () => {
    if (!mainSeriesRef.current || candles.length === 0) return;

    const markers: SeriesMarker<UTCTimestamp>[] = [];

    // 1. Order markers
    orders.forEach(order => {
      const isLong = order.type === 'LONG';
      if (order.status === 'OPEN') {
        markers.push({
          time: order.timestamp as UTCTimestamp,
          position: isLong ? 'belowBar' : 'aboveBar',
          color: isLong ? '#089981' : '#f23645',
          shape: isLong ? 'arrowUp' : 'arrowDown',
          text: `${order.type} @ ${order.entryPrice}`,
        });
      } else if (order.status === 'CLOSED_WIN' && order.closeTimestamp) {
        markers.push({
          time: order.closeTimestamp as UTCTimestamp,
          position: isLong ? 'aboveBar' : 'belowBar',
          color: '#089981',
          shape: 'circle',
          text: `TP HIT +$${order.pnl.toFixed(1)}`,
        });
      } else if (order.status === 'CLOSED_LOSS' && order.closeTimestamp) {
        markers.push({
          time: order.closeTimestamp as UTCTimestamp,
          position: isLong ? 'belowBar' : 'aboveBar',
          color: '#f23645',
          shape: 'circle',
          text: `SL HIT -$${Math.abs(order.pnl).toFixed(1)}`,
        });
      }
    });

    // 2. Detected Pattern markers
    patterns.forEach(pattern => {
      markers.push({
        time: pattern.timestamp as UTCTimestamp,
        position: pattern.type === 'bullish' ? 'belowBar' : pattern.type === 'bearish' ? 'aboveBar' : 'aboveBar',
        color: pattern.type === 'bullish' ? '#26a69a' : pattern.type === 'bearish' ? '#ef5350' : '#ffa726',
        shape: pattern.type === 'bullish' ? 'arrowUp' : pattern.type === 'bearish' ? 'arrowDown' : 'circle',
        text: `REA: ${pattern.name}`,
      });
    });

    // Sort markers chronologically (lightweight-charts requires sorted markers)
    markers.sort((a, b) => Number(a.time) - Number(b.time));
    mainSeriesRef.current.setMarkers(markers);
  };

  useEffect(() => {
    updateMarkers();
  }, [orders, patterns]);

  return (
    <div className="relative w-full h-full flex flex-col bg-[#131722] overflow-hidden select-none">
      <div ref={chartContainerRef} className="w-full h-full" />
    </div>
  );
};
