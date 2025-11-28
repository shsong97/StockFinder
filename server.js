const express = require('express');
const path = require('path');
const axios = require('axios');
const fs = require('fs');
const Database = require('better-sqlite3');
const yahooFinance = require('yahoo-finance2').default;

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static('public'));

// Korean stock list data (will be populated on startup)
let koreanStocks = [];

// --- SQLite setup for favorites ---
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

const db = new Database(path.join(DATA_DIR, 'stockfinder.db'));

// Create favorites table
db.exec(`
    CREATE TABLE IF NOT EXISTS favorites (
        symbol TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        added_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
`);

// Create stocks table
db.exec(`
    CREATE TABLE IF NOT EXISTS stocks (
        symbol TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        market TEXT
    )
`);

// Database helper functions
function getAllFavorites() {
    return db.prepare('SELECT symbol, name FROM favorites ORDER BY added_at DESC').all();
}

function addFavorite(symbol, name) {
    db.prepare('INSERT INTO favorites (symbol, name) VALUES (?, ?)').run(symbol, name);
}

function deleteFavorite(symbol) {
    db.prepare('DELETE FROM favorites WHERE symbol = ?').run(symbol);
}

function favoriteExists(symbol) {
    const result = db.prepare('SELECT symbol FROM favorites WHERE symbol = ?').get(symbol);
    return !!result;
}

function getAllStocks() {
    return db.prepare('SELECT symbol, name, market FROM stocks ORDER BY name').all();
}

function upsertStock(symbol, name, market) {
    db.prepare(`
        INSERT INTO stocks (symbol, name, market)
        VALUES (?, ?, ?)
        ON CONFLICT(symbol) DO UPDATE SET name = excluded.name, market = COALESCE(excluded.market, stocks.market)
    `).run(symbol, name, market || null);
}

function clearStocks() {
    db.prepare('DELETE FROM stocks').run();
}

// Load stock list from CSV
async function loadStocksFromCSV() {
    try {
        const csvPath = path.join(DATA_DIR, 'data_5235_20251128.csv');
        // Read file as buffer and convert from EUC-KR to UTF-8
        const buffer = fs.readFileSync(csvPath);
        const iconv = require('iconv-lite');
        const content = iconv.decode(buffer, 'euc-kr');
        
        const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
        if (lines.length === 0) throw new Error('CSV 파일이 비어 있습니다.');

        // Parse header to find columns
        const header = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
        const codeIdx = header.findIndex(h => /단축코드/i.test(h) || /code/i.test(h));
        const nameIdx = header.findIndex(h => /한글.*종목명/i.test(h) || /name/i.test(h));
        const marketIdx = header.findIndex(h => /시장구분/i.test(h) || /market/i.test(h));
        
        console.log(`📋 CSV 헤더: ${header.slice(0, 5).join(', ')}`);
        console.log(`📍 컬럼 인덱스 - 단축코드: ${codeIdx}, 종목명: ${nameIdx}, 시장: ${marketIdx}`);
        
        if (codeIdx === -1 || nameIdx === -1) throw new Error('필수 컬럼(단축코드, 한글종목명)을 찾을 수 없습니다.');

        clearStocks();
        let count = 0;
        for (let i = 1; i < lines.length; i++) {
            // Handle CSV with quoted fields
            const line = lines[i];
            const cols = line.match(/(".*?"|[^,]+)(?=\s*,|\s*$)/g) || [];
            const cleanCols = cols.map(c => c.replace(/^"|"$/g, '').trim());
            
            if (cleanCols.length < Math.max(codeIdx, nameIdx) + 1) continue;
            const symbol = cleanCols[codeIdx];
            const name = cleanCols[nameIdx];
            const market = marketIdx !== -1 && cleanCols[marketIdx] ? cleanCols[marketIdx] : null;
            
            if (!symbol || !name) continue;
            upsertStock(symbol, name, market);
            count++;
        }
        console.log(`✅ CSV에서 ${count}개 종목을 로드하여 DB에 저장했습니다.`);
        // Update in-memory cache for compatibility
        koreanStocks = getAllStocks().map(s => ({ ...s, price: undefined }));
    } catch (err) {
        console.error('❌ CSV 로드 실패:', err.message);
        console.error(err.stack);
        // Keep existing koreanStocks as is
    }
}

// Fetch Korean stocks from Yahoo Finance
async function fetchKoreanStocks() {
    try {
        console.log('📊 한국 주식 목록 가져오는 중 (Yahoo Finance)...');
        const majorKoreanStocks = [
            { symbol: '005930.KS', code: '005930', name: '삼성전자', market: 'KOSPI' },
            { symbol: '000660.KS', code: '000660', name: 'SK하이닉스', market: 'KOSPI' },
            { symbol: '035420.KS', code: '035420', name: 'NAVER', market: 'KOSPI' },
            { symbol: '005380.KS', code: '005380', name: '현대차', market: 'KOSPI' },
            { symbol: '051910.KS', code: '051910', name: 'LG화학', market: 'KOSPI' },
            { symbol: '035720.KS', code: '035720', name: '카카오', market: 'KOSPI' },
            { symbol: '006400.KS', code: '006400', name: '삼성SDI', market: 'KOSPI' },
            { symbol: '068270.KS', code: '068270', name: '셀트리온', market: 'KOSPI' },
            { symbol: '207940.KS', code: '207940', name: '삼성바이오로직스', market: 'KOSPI' },
            { symbol: '005490.KS', code: '005490', name: 'POSCO홀딩스', market: 'KOSPI' },
            { symbol: '373220.KS', code: '373220', name: 'LG에너지솔루션', market: 'KOSPI' },
            { symbol: '000270.KS', code: '000270', name: '기아', market: 'KOSPI' },
            { symbol: '012330.KS', code: '012330', name: '현대모비스', market: 'KOSPI' },
            { symbol: '028260.KS', code: '028260', name: '삼성물산', market: 'KOSPI' },
            { symbol: '066570.KS', code: '066570', name: 'LG전자', market: 'KOSPI' },
            { symbol: '105560.KS', code: '105560', name: 'KB금융', market: 'KOSPI' },
            { symbol: '055550.KS', code: '055550', name: '신한지주', market: 'KOSPI' },
            { symbol: '003670.KS', code: '003670', name: '포스코퓨처엠', market: 'KOSPI' },
            { symbol: '086790.KS', code: '086790', name: '하나금융지주', market: 'KOSPI' },
            { symbol: '352820.KS', code: '352820', name: '하이브', market: 'KOSPI' },
            { symbol: '036570.KS', code: '036570', name: '엔씨소프트', market: 'KOSPI' },
            { symbol: '017670.KS', code: '017670', name: 'SK텔레콤', market: 'KOSPI' },
            { symbol: '030200.KS', code: '030200', name: 'KT', market: 'KOSPI' },
            { symbol: '015760.KS', code: '015760', name: '한국전력', market: 'KOSPI' },
            { symbol: '032830.KS', code: '032830', name: '삼성생명', market: 'KOSPI' },
            { symbol: '018260.KS', code: '018260', name: '삼성에스디에스', market: 'KOSPI' },
            { symbol: '003550.KS', code: '003550', name: 'LG', market: 'KOSPI' },
            { symbol: '010950.KS', code: '010950', name: 'S-Oil', market: 'KOSPI' },
            { symbol: '096770.KS', code: '096770', name: 'SK이노베이션', market: 'KOSPI' },
            { symbol: '034730.KS', code: '034730', name: 'SK', market: 'KOSPI' },
            { symbol: '259960.KQ', code: '259960', name: '크래프톤', market: 'KOSDAQ' },
            { symbol: '247540.KQ', code: '247540', name: '에코프로비엠', market: 'KOSDAQ' },
            { symbol: '086520.KQ', code: '086520', name: '에코프로', market: 'KOSDAQ' },
            { symbol: '091990.KQ', code: '091990', name: '셀트리온헬스케어', market: 'KOSDAQ' },
            { symbol: '058470.KQ', code: '058470', name: '리노공업', market: 'KOSDAQ' },
            { symbol: '067160.KQ', code: '067160', name: '아프리카TV', market: 'KOSDAQ' },
            { symbol: '196170.KQ', code: '196170', name: '알테오젠', market: 'KOSDAQ' },
            { symbol: '293490.KQ', code: '293490', name: '카카오게임즈', market: 'KOSDAQ' },
            { symbol: '041510.KQ', code: '041510', name: '에스엠', market: 'KOSDAQ' },
            { symbol: '035900.KQ', code: '035900', name: 'JYP Ent.', market: 'KOSDAQ' }
        ];

        const allStocks = [];
        for (const stockInfo of majorKoreanStocks) {
            try {
                const quote = await yahooFinance.quote(stockInfo.symbol);
                if (quote && quote.regularMarketPrice) {
                    allStocks.push({
                        symbol: stockInfo.code,
                        yahooSymbol: stockInfo.symbol,
                        name: stockInfo.name,
                        price: Math.round(quote.regularMarketPrice),
                        market: stockInfo.market
                    });
                }
            } catch {}
        }
        console.log(`✅ Yahoo Finance에서 ${allStocks.length}개 주식 데이터 가져옴`);
        if (allStocks.length > 0) {
            koreanStocks = allStocks;
        }
    } catch (error) {
        console.error('❌ 주식 목록 가져오기 실패:', error.message);
        console.log('⚠️  기본 샘플 데이터를 사용합니다.');
        koreanStocks = [
            { symbol: '005930', name: '삼성전자', price: 71000, market: 'KOSPI' },
            { symbol: '000660', name: 'SK하이닉스', price: 128000, market: 'KOSPI' }
        ];
    }
}

// Get all Korean stocks
app.get('/api/stocks/list', (req, res) => {
    // Get from database if available, otherwise use in-memory cache
    const dbStocks = getAllStocks();
    const stocks = dbStocks.length > 0 ? dbStocks : koreanStocks;
    
    res.json({
        stocks: stocks,
        total: stocks.length
    });
});

// Get favorites
app.get('/api/favorites', (req, res) => {
    const favorites = getAllFavorites();
    res.json({ favorites });
});

// Add to favorites
app.post('/api/favorites', (req, res) => {
    const { symbol, name } = req.body;
    
    if (!symbol || !name) {
        return res.status(400).json({ error: '종목코드와 종목명이 필요합니다.' });
    }

    if (favoriteExists(symbol)) {
        return res.status(400).json({ error: '이미 관심종목에 추가되어 있습니다.' });
    }

    try {
        addFavorite(symbol, name);
        const favorites = getAllFavorites();
        res.json({ success: true, favorites });
    } catch (e) {
        res.status(500).json({ error: '관심종목 추가 중 오류가 발생했습니다.' });
    }
});

// Remove from favorites
app.delete('/api/favorites/:symbol', (req, res) => {
    const { symbol } = req.params;
    try {
        deleteFavorite(symbol);
        const favorites = getAllFavorites();
        res.json({ success: true, favorites });
    } catch (e) {
        res.status(500).json({ error: '관심종목 삭제 중 오류가 발생했습니다.' });
    }
});

// Get stock price by symbol
app.get('/api/stocks/:symbol/price', (req, res) => {
    const { symbol } = req.params;
    // Try in-memory cache first, then database
    let stock = koreanStocks.find(s => s.symbol === symbol);
    
    if (!stock) {
        // Try to find in database
        stock = db.prepare('SELECT symbol, name, market FROM stocks WHERE symbol = ?').get(symbol);
    }
    
    if (!stock) {
        return res.status(404).json({ error: '종목을 찾을 수 없습니다.' });
    }
    
    res.json({
        symbol: stock.symbol,
        name: stock.name,
        price: stock.price,
        market: stock.market
    });
});

// Get historical stock data (last 6 months)
app.get('/api/stocks/:symbol/history', async (req, res) => {
    const { symbol } = req.params;
    // Try in-memory cache first, then database
    let stock = koreanStocks.find(s => s.symbol === symbol);
    
    if (!stock) {
        // Try to find in database
        stock = db.prepare('SELECT symbol, name, market FROM stocks WHERE symbol = ?').get(symbol);
    }
    
    if (!stock) {
        return res.status(404).json({ error: '종목을 찾을 수 없습니다.' });
    }
    
    try {
        // Fetch real historical data from Yahoo Finance
        const yahooSymbol = stock.yahooSymbol || `${symbol}.KS`;
        const endDate = new Date();
        const startDate = new Date();
        startDate.setMonth(startDate.getMonth() - 6); // 6 months ago
        
        const historicalData = await yahooFinance.historical(yahooSymbol, {
            period1: startDate,
            interval: '1d'
        });
        
        if (!historicalData || historicalData.length === 0) {
            throw new Error('히스토리 데이터가 없습니다.');
        }
        
        // Process data - take every 3rd data point to reduce chart density
        const dates = [];
        const prices = [];
        
        for (let i = 0; i < historicalData.length; i += 3) {
            const item = historicalData[i];
            dates.push(new Date(item.date).toLocaleDateString('ko-KR', { 
                month: 'short', 
                day: 'numeric' 
            }));
            prices.push(Math.round(item.close));
        }
        
        console.log(`✅ ${stock.name} - ${dates.length}개 데이터 포인트 (Yahoo Finance)`);
        
        res.json({
            symbol: stock.symbol,
            name: stock.name,
            dates: dates,
            prices: prices,
            source: 'Yahoo Finance'
        });
        
    } catch (error) {
        console.error(`❌ ${stock.name} 히스토리 데이터 오류:`, error.message);
        
        // Fallback to mock data if Yahoo Finance fails
        const dates = [];
        const prices = [];
        const today = new Date();
        const basePrice = stock.price;
        
        for (let i = 60; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - (i * 3));
            dates.push(date.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' }));
            
            const variation = (Math.random() - 0.5) * 0.2;
            const trendFactor = (60 - i) / 60 * 0.1;
            const price = Math.round(basePrice * (1 + variation + trendFactor * (Math.random() - 0.3)));
            prices.push(price);
        }
        
        res.json({
            symbol: stock.symbol,
            name: stock.name,
            dates: dates,
            prices: prices,
            source: 'Mock Data (Fallback)'
        });
    }
});

// Autocomplete suggestions
app.get('/api/stocks/autocomplete', (req, res) => {
    const { query } = req.query;
    
    if (!query) {
        return res.json({ suggestions: [] });
    }
    
    // Search in database using SQL LIKE
    const suggestions = db.prepare(`
        SELECT symbol, name, market 
        FROM stocks 
        WHERE name LIKE ? OR symbol LIKE ?
        ORDER BY symbol
        LIMIT 10
    `).all(`%${query}%`, `%${query}%`);
    
    const result = suggestions.map(stock => ({
        symbol: stock.symbol,
        name: stock.name,
        display: `${stock.name} (${stock.symbol})`
    }));
    
    res.json({ suggestions: result });
});

// Search Korean stocks
app.get('/api/stocks/search', async (req, res) => {
    const { query } = req.query;
    
    if (!query) {
        return res.status(400).json({ error: 'Search query is required' });
    }
    
    // Search in database using SQL LIKE
    const results = db.prepare(`
        SELECT symbol, name, market 
        FROM stocks 
        WHERE name LIKE ? OR symbol LIKE ?
        ORDER BY symbol
    `).all(`%${query}%`, `%${query}%`);
    
    res.json({
        results: results,
        total: results.length
    });
});

// Serve main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`StockFinder server running on http://localhost:${PORT}`);
});

// Initialize data on server startup
(async () => {
    await loadStocksFromCSV();
    await fetchKoreanStocks();
    console.log(`✅ ${koreanStocks.length}개의 주식 데이터를 로드했습니다.`);
})();
