import React, { useState, useEffect, useCallback } from 'react';
import { DollarSign, RefreshCw, Search, AlertCircle, TrendingUp, TrendingDown, ArrowUp, ArrowDown, BarChart3, Table } from 'lucide-react';

const StockDashboard = () => {
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'symbol', direction: 'asc' });
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [viewMode, setViewMode] = useState('table'); // 'table' or 'chart'

  const stockSymbols = ['AAPL', 'GOOGL', 'MSFT', 'AMZN', 'TSLA', 'NVDA', 'META', 'NFLX'];
  
  const API_CONFIG = {
    FINNHUB: {
      API_KEY: 'd2mnikpr01qog444hc20d2mnikpr01qog444hc2g',
      BASE_URL: 'https://finnhub.io/api/v1'
    }
  };

  const SELECTED_API = 'FINNHUB';

  const fetchStockDataFromFinnhub = async (symbol) => {
    const quoteUrl = `${API_CONFIG.FINNHUB.BASE_URL}/quote?symbol=${symbol}&token=${API_CONFIG.FINNHUB.API_KEY}`;
    const profileUrl = `${API_CONFIG.FINNHUB.BASE_URL}/stock/profile2?symbol=${symbol}&token=${API_CONFIG.FINNHUB.API_KEY}`;
    
    const [quoteResponse, profileResponse] = await Promise.all([
      fetch(quoteUrl),
      fetch(profileUrl)
    ]);
    
    const quoteData = await quoteResponse.json();
    const profileData = await profileResponse.json();
    
    if (!quoteData.c) throw new Error(`No data found for ${symbol}`);
    
    const change = quoteData.c - quoteData.pc;
    const changePercent = (change / quoteData.pc) * 100;
    
    return {
      symbol: symbol,
      name: profileData.name || symbol,
      price: quoteData.c,
      change: change,
      changePercent: changePercent,
      volume: quoteData.v || 0,
      marketCap: profileData.marketCapitalization ? (profileData.marketCapitalization * 1000000) : 0,
    };
  };

  const fetchSingleStock = async (symbol) => {
    return fetchStockDataFromFinnhub(symbol);
  };

  const fetchStockData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
      setLoadingProgress(0);
    }
    setError(null);

    const currentConfig = API_CONFIG[SELECTED_API];
    if (!currentConfig.API_KEY || currentConfig.API_KEY.startsWith('YOUR_')) {
      setError(`API key for ${SELECTED_API} is not configured. Please set it in your .env file.`);
      setLoading(false);
      setRefreshing(false);
      setStocks([]);
      return;
    }

    try {
      const results = [];
      const totalStocks = stockSymbols.length;
      
      for (let i = 0; i < stockSymbols.length; i++) {
        const symbol = stockSymbols[i];
        try {
          const data = await fetchSingleStock(symbol);
          results.push({ ...data, error: null });
          
          // Update progress
          const progress = ((i + 1) / totalStocks) * 100;
          setLoadingProgress(progress);
          
          // Add delay between requests to avoid rate limiting
          if (i < stockSymbols.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 200));
          }
        } catch (e) {
          results.push({ symbol, error: e.message });
          setLoadingProgress(((i + 1) / totalStocks) * 100);
        }
      }

      const validResults = results.filter(result => !result.error);
      const errorResults = results.filter(result => result.error);
      
      if (errorResults.length > 0) {
        console.error("API Errors:", errorResults);
        setError(`Failed to fetch data for: ${errorResults.map(e => e.symbol).join(', ')}. The API may be rate-limiting requests.`);
      }

      if (validResults.length > 0) {
        setStocks(validResults);
        setLastUpdated(new Date().toLocaleTimeString());
      } else if (stocks.length === 0) {
        setStocks([]);
        setError("Could not fetch any stock data. The API service might be down or your key is invalid.");
      }
    } catch (err) {
      setError(err.message);
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingProgress(100);
    }
  }, []);

  useEffect(() => {
    fetchStockData();
  }, [fetchStockData]);

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const getSortedStocks = () => {
    const filteredStocks = stocks.filter(stock =>
      stock.symbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (stock.name && stock.name.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    if (!sortConfig.key) return filteredStocks;

    return [...filteredStocks].sort((a, b) => {
      let aValue = a[sortConfig.key];
      let bValue = b[sortConfig.key];
      
      // Handle string comparison for symbol and name
      if (typeof aValue === 'string') {
        aValue = aValue.toLowerCase();
        bValue = bValue.toLowerCase();
      }
      
      if (aValue < bValue) {
        return sortConfig.direction === 'asc' ? -1 : 1;
      }
      if (aValue > bValue) {
        return sortConfig.direction === 'asc' ? 1 : -1;
      }
      return 0;
    });
  };

  const getSortIcon = (columnKey) => {
    if (sortConfig.key !== columnKey) {
      return null;
    }
    return sortConfig.direction === 'asc' ? 
      <ArrowUp style={{ width: '14px', height: '14px', marginLeft: '4px' }} /> :
      <ArrowDown style={{ width: '14px', height: '14px', marginLeft: '4px' }} />;
  };

  // Chart Component
  const ChartView = () => {
    const sortedStocks = getSortedStocks();
    const maxPrice = Math.max(...sortedStocks.map(stock => stock.price));
    const maxChangePercent = Math.max(...sortedStocks.map(stock => Math.abs(stock.changePercent)));

    return (
      <div style={{
        backgroundColor: '#334155',
        borderRadius: '12px',
        overflow: 'hidden',
        boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
        padding: '24px'
      }}>
        {/* Chart Header */}
        <div style={{
          marginBottom: '32px',
          paddingBottom: '16px',
          borderBottom: '1px solid #475569'
        }}>
          <h3 style={{ 
            color: 'white', 
            fontSize: '20px', 
            fontWeight: 'bold', 
            margin: 0,
            marginBottom: '8px'
          }}>
            Stock Price Comparison
          </h3>
          <p style={{ color: '#94a3b8', fontSize: '14px', margin: 0 }}>
            Visual comparison of current stock prices
          </p>
        </div>

        {/* Price Chart */}
        <div style={{ marginBottom: '40px' }}>
          <h4 style={{ 
            color: '#cbd5e1', 
            fontSize: '16px', 
            fontWeight: '600', 
            marginBottom: '20px' 
          }}>
            Stock Prices
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {sortedStocks.map((stock) => (
              <div key={`price-${stock.symbol}`} style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px'
              }}>
                <div style={{ 
                  width: '60px', 
                  fontSize: '14px', 
                  fontWeight: 'bold',
                  color: 'white',
                  textAlign: 'right'
                }}>
                  {stock.symbol}
                </div>
                <div style={{ 
                  flex: 1, 
                  height: '32px',
                  backgroundColor: '#475569',
                  borderRadius: '4px',
                  position: 'relative',
                  overflow: 'hidden'
                }}>
                  <div style={{
                    height: '100%',
                    width: `${(stock.price / maxPrice) * 100}%`,
                    backgroundColor: '#10b981',
                    borderRadius: '4px',
                    transition: 'width 0.5s ease-in-out'
                  }}></div>
                </div>
                <div style={{ 
                  width: '80px', 
                  fontSize: '14px', 
                  fontWeight: '600',
                  color: 'white',
                  textAlign: 'left'
                }}>
                  ${stock.price.toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Performance Chart */}
        <div>
          <h4 style={{ 
            color: '#cbd5e1', 
            fontSize: '16px', 
            fontWeight: '600', 
            marginBottom: '20px' 
          }}>
            Daily Performance (%)
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {sortedStocks.map((stock) => (
              <div key={`perf-${stock.symbol}`} style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px'
              }}>
                <div style={{ 
                  width: '60px', 
                  fontSize: '14px', 
                  fontWeight: 'bold',
                  color: 'white',
                  textAlign: 'right'
                }}>
                  {stock.symbol}
                </div>
                <div style={{ 
                  flex: 1, 
                  height: '32px',
                  backgroundColor: '#475569',
                  borderRadius: '4px',
                  position: 'relative',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  {/* Center line */}
                  <div style={{
                    position: 'absolute',
                    left: '50%',
                    top: '0',
                    bottom: '0',
                    width: '2px',
                    backgroundColor: '#64748b',
                    transform: 'translateX(-50%)'
                  }}></div>
                  {/* Performance bar */}
                  <div style={{
                    height: '100%',
                    width: `${Math.abs(stock.changePercent / maxChangePercent) * 50}%`,
                    backgroundColor: stock.changePercent >= 0 ? '#10b981' : '#ef4444',
                    borderRadius: '2px',
                    transition: 'width 0.5s ease-in-out',
                    position: 'absolute',
                    [stock.changePercent >= 0 ? 'left' : 'right']: '50%'
                  }}></div>
                </div>
                <div style={{ 
                  width: '80px', 
                  fontSize: '14px', 
                  fontWeight: '600',
                  color: stock.changePercent >= 0 ? '#10b981' : '#ef4444',
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}>
                  {stock.changePercent >= 0 ? 
                    <TrendingUp style={{ width: '14px', height: '14px' }} /> : 
                    <TrendingDown style={{ width: '14px', height: '14px' }} />
                  }
                  {stock.changePercent >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                </div>
              </div>
            ))}
          </div>
        </div>

        {sortedStocks.length === 0 && (
          <div style={{
            padding: '48px',
            textAlign: 'center',
            color: '#94a3b8'
          }}>
            {searchTerm ? `No stocks found matching "${searchTerm}"` : 'No stock data available'}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        backgroundColor: '#1e293b',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white'
      }}>
        <div style={{ textAlign: 'center', maxWidth: '400px', width: '100%', padding: '0 20px' }}>
          {/* Animated Spinner */}
          <div style={{
            width: '64px',
            height: '64px',
            border: '4px solid #334155',
            borderTop: '4px solid #10b981',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 24px'
          }}></div>
          
          {/* Loading Text */}
          <h2 style={{ 
            fontSize: '24px', 
            fontWeight: 'bold', 
            margin: '0 0 16px', 
            color: '#f8fafc' 
          }}>
            Loading Market Data
          </h2>
          
          <p style={{ 
            color: '#94a3b8', 
            margin: '0 0 24px',
            fontSize: '16px'
          }}>
            Fetching real-time stock information...
          </p>
          
          {/* Progress Bar */}
          <div style={{
            width: '100%',
            height: '8px',
            backgroundColor: '#334155',
            borderRadius: '4px',
            overflow: 'hidden',
            marginBottom: '16px'
          }}>
            <div style={{
              width: `${loadingProgress}%`,
              height: '100%',
              backgroundColor: '#10b981',
              transition: 'width 0.3s ease-in-out',
              borderRadius: '4px'
            }}></div>
          </div>
          
          {/* Progress Text */}
          <p style={{ 
            color: '#64748b', 
            fontSize: '14px',
            margin: 0
          }}>
            {Math.round(loadingProgress)}% complete
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#1e293b',
      color: 'white',
      padding: '24px',
      fontFamily: 'system-ui, -apple-system, sans-serif'
    }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '32px',
          flexWrap: 'wrap',
          gap: '16px'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
              <DollarSign style={{ color: '#10b981', width: '32px', height: '32px' }} />
              <h1 style={{ fontSize: '32px', fontWeight: 'bold', margin: 0 }}>Stock Dashboard</h1>
            </div>
            <p style={{ color: '#94a3b8', margin: 0 }}>Real-time stock market data and analytics</p>
          </div>
          <button
            onClick={() => fetchStockData(true)}
            disabled={refreshing}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: '#10b981',
              color: 'white',
              border: 'none',
              padding: '12px 16px',
              borderRadius: '8px',
              cursor: refreshing ? 'not-allowed' : 'pointer',
              opacity: refreshing ? 0.5 : 1,
              fontSize: '14px',
              fontWeight: '500',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => {
              if (!refreshing) e.target.style.backgroundColor = '#059669';
            }}
            onMouseLeave={(e) => {
              if (!refreshing) e.target.style.backgroundColor = '#10b981';
            }}
          >
            <RefreshCw style={{ 
              width: '16px', 
              height: '16px',
              animation: refreshing ? 'spin 1s linear infinite' : 'none'
            }} />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {/* View Toggle Buttons */}
        <div style={{ 
          display: 'flex', 
          gap: '8px', 
          marginBottom: '24px' 
        }}>
          <button
            onClick={() => setViewMode('table')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: viewMode === 'table' ? '#10b981' : '#475569',
              color: 'white',
              border: 'none',
              padding: '10px 16px',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: '500',
              transition: 'all 0.2s'
            }}
          >
            <Table style={{ width: '16px', height: '16px' }} />
            Table View
          </button>
          <button
            onClick={() => setViewMode('chart')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: viewMode === 'chart' ? '#10b981' : '#475569',
              color: 'white',
              border: 'none',
              padding: '10px 16px',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: '500',
              transition: 'all 0.2s'
            }}
          >
            <BarChart3 style={{ width: '16px', height: '16px' }} />
            Chart View
          </button>
        </div>

        {/* Search and Results Info */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ position: 'relative', marginBottom: '16px' }}>
            <Search style={{
              position: 'absolute',
              left: '16px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#94a3b8',
              width: '20px',
              height: '20px'
            }} />
            <input
              type="text"
              placeholder="Search stocks by symbol or company name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                paddingLeft: '48px',
                paddingRight: '16px',
                paddingTop: '12px',
                paddingBottom: '12px',
                backgroundColor: '#334155',
                border: '1px solid #475569',
                borderRadius: '8px',
                color: 'white',
                fontSize: '16px',
                outline: 'none',
                transition: 'border-color 0.2s'
              }}
              onFocus={(e) => e.target.style.borderColor = '#10b981'}
              onBlur={(e) => e.target.style.borderColor = '#475569'}
            />
          </div>
          
          {/* Results Counter */}
          {searchTerm && (
            <p style={{ 
              color: '#94a3b8', 
              fontSize: '14px', 
              margin: 0,
              marginBottom: '16px'
            }}>
              {getSortedStocks().length} of {stocks.length} stocks match "{searchTerm}"
            </p>
          )}
        </div>

        {/* Error Message */}
        {error && (
          <div style={{
            marginBottom: '24px',
            padding: '16px',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid #dc2626',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px'
          }}>
            <AlertCircle style={{ color: '#ef4444', width: '20px', height: '20px' }} />
            <p style={{ color: '#fca5a5', margin: 0 }}>{error}</p>
          </div>
        )}

        {/* Content - Table or Chart View */}
        {viewMode === 'table' ? (
          /* Table View */
          <div style={{
            backgroundColor: '#334155',
            borderRadius: '12px',
            overflow: 'hidden',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
          }}>
            {/* Table Header */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr 1fr',
              gap: '16px',
              padding: '16px 24px',
              backgroundColor: '#475569',
              color: '#cbd5e1',
              fontSize: '14px',
              fontWeight: '600',
              textTransform: 'uppercase',
              letterSpacing: '0.05em'
            }}>
              <div 
                style={{ 
                  textAlign: 'left', 
                  cursor: 'pointer', 
                  display: 'flex', 
                  alignItems: 'center',
                  transition: 'color 0.2s'
                }}
                onClick={() => handleSort('symbol')}
                onMouseEnter={(e) => e.target.style.color = 'white'}
                onMouseLeave={(e) => e.target.style.color = '#cbd5e1'}
              >
                Symbol {getSortIcon('symbol')}
              </div>
              <div 
                style={{ 
                  textAlign: 'right', 
                  cursor: 'pointer', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'flex-end',
                  transition: 'color 0.2s'
                }}
                onClick={() => handleSort('price')}
                onMouseEnter={(e) => e.target.style.color = 'white'}
                onMouseLeave={(e) => e.target.style.color = '#cbd5e1'}
              >
                Price {getSortIcon('price')}
              </div>
              <div 
                style={{ 
                  textAlign: 'right', 
                  cursor: 'pointer', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'flex-end',
                  transition: 'color 0.2s'
                }}
                onClick={() => handleSort('change')}
                onMouseEnter={(e) => e.target.style.color = 'white'}
                onMouseLeave={(e) => e.target.style.color = '#cbd5e1'}
              >
                Change {getSortIcon('change')}
              </div>
              <div 
                style={{ 
                  textAlign: 'right', 
                  cursor: 'pointer', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'flex-end',
                  transition: 'color 0.2s'
                }}
                onClick={() => handleSort('changePercent')}
                onMouseEnter={(e) => e.target.style.color = 'white'}
                onMouseLeave={(e) => e.target.style.color = '#cbd5e1'}
              >
                Change % {getSortIcon('changePercent')}
              </div>
            </div>

            {/* Table Body */}
            <div>
              {getSortedStocks().length > 0 ? (
                getSortedStocks().map((stock) => (
                  <div 
                    key={stock.symbol} 
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr 1fr 1fr',
                      gap: '16px',
                      padding: '20px 24px',
                      borderBottom: '1px solid #475569',
                      transition: 'background-color 0.2s',
                      cursor: 'pointer'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(71, 85, 105, 0.3)'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    <div style={{ textAlign: 'left' }}>
                      <div style={{ fontWeight: 'bold', fontSize: '18px', color: 'white', marginBottom: '4px' }}>
                        {stock.symbol}
                      </div>
                      {stock.name && stock.name !== stock.symbol && (
                        <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                          {stock.name.length > 20 ? stock.name.substring(0, 20) + '...' : stock.name}
                        </div>
                      )}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: '600', color: 'white', fontSize: '18px' }}>
                        ${stock.price.toFixed(2)}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        gap: '4px',
                        fontWeight: '600',
                        color: stock.change >= 0 ? '#10b981' : '#ef4444'
                      }}>
                        {stock.change >= 0 ? 
                          <TrendingUp style={{ width: '16px', height: '16px' }} /> : 
                          <TrendingDown style={{ width: '16px', height: '16px' }} />
                        }
                        <span>
                          {stock.change >= 0 ? '+' : ''}${stock.change.toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{
                        display: 'inline-block',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        fontSize: '14px',
                        fontWeight: '600',
                        backgroundColor: stock.changePercent >= 0 ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                        color: stock.changePercent >= 0 ? '#10b981' : '#ef4444'
                      }}>
                        {stock.changePercent >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{
                  padding: '48px',
                  textAlign: 'center',
                  color: '#94a3b8'
                }}>
                  {searchTerm ? `No stocks found matching "${searchTerm}"` : 'No stock data available'}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Chart View */
          <ChartView />
        )}

        {/* Footer */}
        {lastUpdated && (
          <div style={{
            marginTop: '24px',
            textAlign: 'center',
            color: '#64748b',
            fontSize: '14px'
          }}>
            Last updated: {lastUpdated}
          </div>
        )}
      </div>

      {/* CSS Animation */}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default StockDashboard;