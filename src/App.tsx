import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  SymbolInfo,
  Timeframe,
  Candle,
  IndicatorConfig,
  TradeOrder,
  REAReasoningResult,
  REAExecutionPlan,
  REAAnalysisMetrics,
} from './types';
import { SUPPORTED_SYMBOLS, generateCandleData, generateNextTick, fetchLiveMarketData } from './utils/dataGenerator';
import { REAAgent } from './agents/reaAgent';
import { TopToolbar } from './components/TopToolbar';
import { DrawingToolbar } from './components/DrawingToolbar';
import { TradingChart } from './components/TradingChart';
import { SubIndicatorChart } from './components/SubIndicatorChart';
import { IndicatorModal } from './components/IndicatorModal';
import { CustomScriptStudio } from './components/CustomScriptStudio';
import { REAPanel } from './components/REAPanel';
import { TradeHistoryModal } from './components/TradeHistoryModal';
import { OrderTicketModal } from './components/OrderTicketModal';

const DEFAULT_INDICATORS: IndicatorConfig[] = [
  {
    id: 'ind-ema-20',
    type: 'EMA',
    name: 'EMA 20 (Fast Trend)',
    enabled: true,
    color: '#2962ff',
    pane: 'main',
    params: { period: 20 },
  },
  {
    id: 'ind-ema-50',
    type: 'EMA',
    name: 'EMA 50 (Slow Trend)',
    enabled: true,
    color: '#ff9800',
    pane: 'main',
    params: { period: 50 },
  },
  {
    id: 'ind-supertrend',
    type: 'Supertrend',
    name: 'Supertrend (10, 3)',
    enabled: false,
    color: '#00e676',
    pane: 'main',
    params: { period: 10, multiplier: 3 },
  },
  {
    id: 'ind-bb',
    type: 'BollingerBands',
    name: 'Bollinger Bands (20, 2)',
    enabled: false,
    color: '#ab47bc',
    pane: 'main',
    params: { period: 20, stdDev: 2 },
  },
  {
    id: 'ind-vwap',
    type: 'VWAP',
    name: 'VWAP (Volume Weighted)',
    enabled: false,
    color: '#ff4081',
    pane: 'main',
    params: {},
  },
  {
    id: 'ind-rsi',
    type: 'RSI',
    name: 'RSI (14)',
    enabled: true,
    color: '#7e57c2',
    pane: 'sub',
    params: { period: 14 },
  },
  {
    id: 'ind-macd',
    type: 'MACD',
    name: 'MACD (12, 26, 9)',
    enabled: false,
    color: '#2962ff',
    pane: 'sub',
    params: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 },
  },
  {
    id: 'ind-atr',
    type: 'ATR',
    name: 'ATR (14)',
    enabled: false,
    color: '#ff9800',
    pane: 'sub',
    params: { period: 14 },
  },
  {
    id: 'ind-st-rsi-vol',
    type: 'Custom',
    name: 'Supertrend + RSI + Volume Confluence',
    enabled: false,
    color: '#00e676',
    pane: 'sub',
    params: {},
    customScript: `// Supertrend + RSI + Volume Confluence Oscillator (-100 to +100)
const st = supertrend(10, 3);
const r = rsi(14);
const vSMA = volSMA(20);

return candles.map((c, i) => {
  const dir = st.direction[i]?.dir || 0;
  const rVal = r[i] || 50;
  const isVolSurge = c.volume > (vSMA[i] || 0) * 1.15;

  let score = 0;
  score += dir * 40;
  if (rVal >= 55) score += 30;
  else if (rVal <= 45) score -= 30;
  if (isVolSurge) score += dir * 30;
  return score;
});`,
  },
];

export const App: React.FC = () => {
  const [currentSymbol, setCurrentSymbol] = useState<SymbolInfo>(SUPPORTED_SYMBOLS[0]);
  const [timeframe, setTimeframe] = useState<Timeframe>('15m');
  const [chartType, setChartType] = useState<'candles' | 'line' | 'area'>('candles');
  const [candles, setCandles] = useState<Candle[]>([]);
  const [activeCandle, setActiveCandle] = useState<Candle | null>(null);

  const [indicators, setIndicators] = useState<IndicatorConfig[]>(DEFAULT_INDICATORS);

  const [reasoning, setReasoning] = useState<REAReasoningResult | null>(null);
  const [executionPlan, setExecutionPlan] = useState<REAExecutionPlan | null>(null);
  const [orders, setOrders] = useState<TradeOrder[]>([]);
  const [accountBalance, setAccountBalance] = useState<number>(100000);
  const [metrics, setMetrics] = useState<REAAnalysisMetrics>(REAAgent.analyze([]));

  // Modals & Panels
  const [isREAPanelOpen, setIsREAPanelOpen] = useState(true);
  const [isIndicatorModalOpen, setIsIndicatorModalOpen] = useState(false);
  const [isScriptStudioOpen, setIsScriptStudioOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);

  // Order Ticket Modal State
  const [isOrderTicketOpen, setIsOrderTicketOpen] = useState(false);
  const [ticketDirection, setTicketDirection] = useState<'LONG' | 'SHORT'>('LONG');

  const [activeTool, setActiveTool] = useState('cursor');
  const [isMagnetActive, setIsMagnetActive] = useState(true);

  const candlesRef = useRef<Candle[]>([]);
  candlesRef.current = candles;

  useEffect(() => {
    let isCancelled = false;

    async function loadData() {
      const liveData = await fetchLiveMarketData(currentSymbol, timeframe);
      if (isCancelled) return;

      const finalCandles = liveData && liveData.length > 20
        ? liveData
        : generateCandleData(currentSymbol, timeframe, 200);

      setCandles(finalCandles);
      const last = finalCandles[finalCandles.length - 1];
      setActiveCandle(last);

      const r = REAAgent.reason(finalCandles, currentSymbol.symbol, timeframe);
      setReasoning(r);
      const plan = REAAgent.execute(r, finalCandles, accountBalance, 2);
      setExecutionPlan(plan);
    }

    loadData();

    return () => {
      isCancelled = true;
    };
  }, [currentSymbol, timeframe]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (candlesRef.current.length === 0) return;

      const lastCandle = activeCandle || candlesRef.current[candlesRef.current.length - 1];
      const { candle: updatedCandle, isNewCandle } = generateNextTick(lastCandle, timeframe, currentSymbol);

      setActiveCandle(updatedCandle);

      if (isNewCandle) {
        setCandles(prev => {
          const nextCandles = [...prev.slice(1), updatedCandle];
          const r = REAAgent.reason(nextCandles, currentSymbol.symbol, timeframe);
          setReasoning(r);
          const plan = REAAgent.execute(r, nextCandles, accountBalance, 2);
          setExecutionPlan(plan);
          return nextCandles;
        });
      }

      const currentPrice = updatedCandle.close;
      setOrders(prevOrders => {
        let hasClosedOrders = false;
        const updatedOrders = prevOrders.map(order => {
          if (order.status !== 'OPEN' || order.symbol !== currentSymbol.symbol) {
            return order;
          }

          const isLong = order.type === 'LONG';
          const pnl = isLong
            ? (currentPrice - order.entryPrice) * order.quantity
            : (order.entryPrice - currentPrice) * order.quantity;
          const pnlPercent = isLong
            ? ((currentPrice - order.entryPrice) / order.entryPrice) * 100
            : ((order.entryPrice - currentPrice) / order.entryPrice) * 100;

          if (order.takeProfit > 0) {
            if ((isLong && currentPrice >= order.takeProfit) || (!isLong && currentPrice <= order.takeProfit)) {
              hasClosedOrders = true;
              return {
                ...order,
                currentPrice,
                exitPrice: order.takeProfit,
                status: 'CLOSED_WIN' as const,
                closeTimestamp: updatedCandle.time,
                pnl: isLong
                  ? (order.takeProfit - order.entryPrice) * order.quantity
                  : (order.entryPrice - order.takeProfit) * order.quantity,
                pnlPercent: isLong
                  ? ((order.takeProfit - order.entryPrice) / order.entryPrice) * 100
                  : ((order.entryPrice - order.takeProfit) / order.entryPrice) * 100,
              };
            }
          }

          if (order.stopLoss > 0) {
            if ((isLong && currentPrice <= order.stopLoss) || (!isLong && currentPrice >= order.stopLoss)) {
              hasClosedOrders = true;
              return {
                ...order,
                currentPrice,
                exitPrice: order.stopLoss,
                status: 'CLOSED_LOSS' as const,
                closeTimestamp: updatedCandle.time,
                pnl: isLong
                  ? (order.stopLoss - order.entryPrice) * order.quantity
                  : (order.entryPrice - order.stopLoss) * order.quantity,
                pnlPercent: isLong
                  ? ((order.stopLoss - order.entryPrice) / order.entryPrice) * 100
                  : ((order.entryPrice - order.stopLoss) / order.entryPrice) * 100,
              };
            }
          }

          return {
            ...order,
            currentPrice,
            pnl,
            pnlPercent,
          };
        });

        if (hasClosedOrders) {
          setTimeout(() => {
            setMetrics(REAAgent.analyze(updatedOrders));
          }, 0);
        }

        return updatedOrders;
      });
    }, 1200);

    return () => clearInterval(interval);
  }, [activeCandle, timeframe, currentSymbol, accountBalance]);

  // Execute an REA Plan with user-customized Quantity, SL, and TP
  const handleExecutePlan = useCallback(
    (customizedPlan: {
      direction: 'LONG' | 'SHORT';
      symbol: string;
      entryPrice: number;
      stopLoss: number;
      takeProfit: number;
      quantity: number;
    }) => {
      const currentPrice = activeCandle?.close || customizedPlan.entryPrice;

      const newOrder: TradeOrder = {
        id: `rea-order-${Date.now()}`,
        timestamp: Math.floor(Date.now() / 1000),
        symbol: customizedPlan.symbol,
        type: customizedPlan.direction,
        entryPrice: currentPrice,
        currentPrice,
        quantity: customizedPlan.quantity,
        stopLoss: customizedPlan.stopLoss,
        takeProfit: customizedPlan.takeProfit,
        status: 'OPEN',
        pnl: 0,
        pnlPercent: 0,
        openedByREA: true,
      };

      setOrders(prev => [newOrder, ...prev]);
    },
    [activeCandle]
  );

  // Place custom order from Order Ticket Modal
  const handlePlaceTicketOrder = useCallback(
    (orderData: {
      type: 'LONG' | 'SHORT';
      quantity: number;
      entryPrice: number;
      stopLoss: number;
      takeProfit: number;
    }) => {
      const newOrder: TradeOrder = {
        id: `ticket-${Date.now()}`,
        timestamp: Math.floor(Date.now() / 1000),
        symbol: currentSymbol.symbol,
        type: orderData.type,
        entryPrice: orderData.entryPrice,
        currentPrice: orderData.entryPrice,
        quantity: orderData.quantity,
        stopLoss: orderData.stopLoss,
        takeProfit: orderData.takeProfit,
        status: 'OPEN',
        pnl: 0,
        pnlPercent: 0,
        openedByREA: false,
      };

      setOrders(prev => [newOrder, ...prev]);
    },
    [currentSymbol]
  );

  // Open Order Ticket for Buy/Sell
  const handleOpenOrderTicket = useCallback((dir: 'LONG' | 'SHORT') => {
    setTicketDirection(dir);
    setIsOrderTicketOpen(true);
  }, []);

  // Update SL and TP on an already open trade
  const handleUpdateOrderSLTP = useCallback((orderId: string, newSL: number, newTP: number) => {
    setOrders(prev =>
      prev.map(o => (o.id === orderId ? { ...o, stopLoss: newSL, takeProfit: newTP } : o))
    );
  }, []);

  // Close specific position manually
  const handleCloseOrder = useCallback(
    (orderId: string) => {
      setOrders(prev => {
        const nextOrders = prev.map(o => {
          if (o.id === orderId && o.status === 'OPEN') {
            const isWin = o.pnl >= 0;
            return {
              ...o,
              exitPrice: o.currentPrice,
              status: (isWin ? 'CLOSED_WIN' : 'CLOSED_LOSS') as any,
              closeTimestamp: Math.floor(Date.now() / 1000),
            };
          }
          return o;
        });
        setMetrics(REAAgent.analyze(nextOrders));
        return nextOrders;
      });
    },
    []
  );

  const handleResetPortfolio = useCallback(() => {
    setOrders([]);
    setAccountBalance(100000);
    setMetrics(REAAgent.analyze([]));
  }, []);

  const handleToggleIndicator = (id: string) => {
    setIndicators(prev =>
      prev.map(ind => (ind.id === id ? { ...ind, enabled: !ind.enabled } : ind))
    );
  };

  const handleUpdateParams = (id: string, params: Record<string, any>) => {
    setIndicators(prev =>
      prev.map(ind => (ind.id === id ? { ...ind, params } : ind))
    );
  };

  const handleUpdateColor = (id: string, color: string) => {
    setIndicators(prev =>
      prev.map(ind => (ind.id === id ? { ...ind, color } : ind))
    );
  };

  const handleAddCustomIndicator = (config: IndicatorConfig) => {
    setIndicators(prev => [...prev, config]);
  };

  const handleRemoveIndicator = (id: string) => {
    setIndicators(prev =>
      prev.map(ind => (ind.id === id ? { ...ind, enabled: false } : ind))
    );
  };

  const subIndicators = indicators.filter(ind => ind.enabled && ind.pane === 'sub');
  const activeCount = indicators.filter(ind => ind.enabled).length;

  const openPnL = orders
    .filter(o => o.status === 'OPEN')
    .reduce((sum, o) => sum + o.pnl, 0);

  return (
    <div className="flex flex-col h-screen w-screen bg-[#131722] text-[#d1d4dc] overflow-hidden">
      <TopToolbar
        currentSymbol={currentSymbol}
        onSelectSymbol={setCurrentSymbol}
        timeframe={timeframe}
        onSelectTimeframe={setTimeframe}
        chartType={chartType}
        onChangeChartType={setChartType}
        onOpenIndicators={() => setIsIndicatorModalOpen(true)}
        activeIndicatorCount={activeCount}
        onOpenScriptStudio={() => setIsScriptStudioOpen(true)}
        isREAPanelOpen={isREAPanelOpen}
        onToggleREAPanel={() => setIsREAPanelOpen(!isREAPanelOpen)}
        reaSignal={reasoning?.signal || 'NEUTRAL'}
        reaConfidence={reasoning?.confidenceScore || 50}
        activeCandle={activeCandle}
        prevCandle={candles.length > 1 ? candles[candles.length - 2] : null}
        onOpenTradeHistory={() => setIsHistoryModalOpen(true)}
        accountBalance={accountBalance + metrics.totalPnL}
        openPnL={openPnL}
        onOpenOrderTicket={handleOpenOrderTicket}
      />

      <div className="flex-1 flex overflow-hidden relative">
        <DrawingToolbar
          activeTool={activeTool}
          onSelectTool={setActiveTool}
          onClearDrawings={() => {}}
          isMagnetActive={isMagnetActive}
          onToggleMagnet={() => setIsMagnetActive(!isMagnetActive)}
          onResetZoom={() => {}}
        />

        <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#131722] relative">
          <div className="flex-1 w-full h-full relative">
            <TradingChart
              candles={candles}
              activeCandle={activeCandle}
              indicators={indicators}
              activePlan={executionPlan}
              orders={orders}
              patterns={reasoning?.patterns || []}
              chartType={chartType}
              drawingsTool={activeTool}
            />
          </div>

          {subIndicators.map(ind => (
            <SubIndicatorChart
              key={ind.id}
              candles={candles}
              indicator={ind}
              onRemove={handleRemoveIndicator}
              onOpenSettings={() => setIsIndicatorModalOpen(true)}
            />
          ))}
        </div>

        {isREAPanelOpen && (
          <REAPanel
            isOpen={isREAPanelOpen}
            onClose={() => setIsREAPanelOpen(false)}
            reasoning={reasoning}
            executionPlan={executionPlan}
            orders={orders}
            metrics={metrics}
            onExecutePlan={handleExecutePlan}
            onCloseOrder={handleCloseOrder}
            onUpdateOrderSLTP={handleUpdateOrderSLTP}
            onResetPortfolio={handleResetPortfolio}
            accountBalance={accountBalance + metrics.totalPnL}
          />
        )}
      </div>

      {/* Order Ticket Modal (Customize Quantity, SL, TP) */}
      <OrderTicketModal
        isOpen={isOrderTicketOpen}
        onClose={() => setIsOrderTicketOpen(false)}
        direction={ticketDirection}
        currentSymbol={currentSymbol}
        activeCandle={activeCandle}
        accountBalance={accountBalance + metrics.totalPnL}
        onPlaceOrder={handlePlaceTicketOrder}
      />

      <IndicatorModal
        isOpen={isIndicatorModalOpen}
        onClose={() => setIsIndicatorModalOpen(false)}
        indicators={indicators}
        onToggleIndicator={handleToggleIndicator}
        onUpdateParams={handleUpdateParams}
        onUpdateColor={handleUpdateColor}
      />

      <CustomScriptStudio
        isOpen={isScriptStudioOpen}
        onClose={() => setIsScriptStudioOpen(false)}
        candles={candles}
        onAddCustomIndicator={handleAddCustomIndicator}
      />

      <TradeHistoryModal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        orders={orders}
        onClearHistory={handleResetPortfolio}
      />
    </div>
  );
};

export default App;
