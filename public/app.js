const searchInput = document.getElementById('searchInput');
const searchButton = document.getElementById('searchButton');
const resultsContainer = document.getElementById('results');
const autocompleteContainer = document.getElementById('autocomplete');
const favoritesContainer = document.getElementById('favorites');

let debounceTimer;
let favorites = [];

// Autocomplete functionality
async function getAutocompleteSuggestions(query) {
    console.log('🔍 자동완성 검색:', query);
    
    if (!query.trim()) {
        hideAutocomplete();
        return;
    }
    
    try {
        const url = `/api/stocks/autocomplete?query=${encodeURIComponent(query)}`;
        console.log('📡 API 호출:', url);
        
        const response = await fetch(url);
        const data = await response.json();
        
        console.log('✅ API 응답:', data);
        
        if (data.suggestions.length > 0) {
            showAutocomplete(data.suggestions);
        } else {
            hideAutocomplete();
            console.log('❌ 검색 결과 없음');
        }
    } catch (error) {
        console.error('❌ Autocomplete error:', error);
        hideAutocomplete();
    }
}

function showAutocomplete(suggestions) {
    console.log('📋 자동완성 표시:', suggestions.length, '개 항목');
    
    autocompleteContainer.innerHTML = suggestions.map(suggestion => `
        <div class="autocomplete-item" data-symbol="${suggestion.symbol}" data-name="${suggestion.name}">
            <span class="autocomplete-name">${suggestion.name}</span>
            <span class="autocomplete-symbol">${suggestion.symbol}</span>
        </div>
    `).join('');
    
    autocompleteContainer.style.display = 'block';
    console.log('✅ 자동완성 드롭다운 표시됨');
    
    // Add click event to each suggestion
    document.querySelectorAll('.autocomplete-item').forEach(item => {
        item.addEventListener('click', () => {
            const name = item.dataset.name;
            console.log('👆 항목 선택됨:', name);
            searchInput.value = name;
            hideAutocomplete();
            searchStocks(name);
        });
    });
}

function hideAutocomplete() {
    autocompleteContainer.style.display = 'none';
    autocompleteContainer.innerHTML = '';
}

// Load Korean stock list on page load
async function loadStockList() {
    try {
        resultsContainer.innerHTML = '<div class="loading">주식 목록 로딩 중...</div>';
        
        const response = await fetch('/api/stocks/list');
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error('목록을 불러오는데 실패했습니다.');
        }
        
        displayResults(data.stocks);
    } catch (error) {
        resultsContainer.innerHTML = `<div class="error-message">${error.message}</div>`;
    }
}

// Favorites management
async function loadFavorites() {
    try {
        const response = await fetch('/api/favorites');
        const data = await response.json();
        favorites = data.favorites;
        displayFavorites();
    } catch (error) {
        console.error('Failed to load favorites:', error);
    }
}

async function addToFavorites(symbol, name) {
    try {
        const response = await fetch('/api/favorites', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ symbol, name })
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            alert(data.error);
            return;
        }
        
        favorites = data.favorites;
        displayFavorites();
        alert(`${name}이(가) 관심종목에 추가되었습니다.`);
    } catch (error) {
        console.error('Failed to add favorite:', error);
        alert('관심종목 추가에 실패했습니다.');
    }
}

async function removeFromFavorites(symbol) {
    try {
        const response = await fetch(`/api/favorites/${symbol}`, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        favorites = data.favorites;
        displayFavorites();
    } catch (error) {
        console.error('Failed to remove favorite:', error);
    }
}

function getStockPrice(symbol, name) {
    // 네이버 증권 페이지로 이동
    const naverStockUrl = `https://finance.naver.com/item/main.naver?code=${symbol}`;
    window.open(naverStockUrl, '_blank');
}

// Chart functionality
let currentChart = null;

async function showStockChart(symbol, name) {
    try {
        const modal = document.getElementById('chartModal');
        const chartTitle = document.getElementById('chartTitle');
        chartTitle.textContent = `${name} (${symbol}) - 최근 6개월 주가`;
        
        modal.style.display = 'block';
        
        // Fetch historical data
        const response = await fetch(`/api/stocks/${symbol}/history`);
        const data = await response.json();
        
        if (!response.ok) {
            alert(data.error);
            closeChartModal();
            return;
        }
        
        // Destroy previous chart if exists
        if (currentChart) {
            currentChart.destroy();
        }
        
        // Create chart
        const ctx = document.getElementById('stockChart').getContext('2d');
        currentChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: data.dates,
                datasets: [{
                    label: '종가 (원)',
                    data: data.prices,
                    borderColor: '#667eea',
                    backgroundColor: 'rgba(102, 126, 234, 0.1)',
                    borderWidth: 2,
                    tension: 0.4,
                    fill: true,
                    pointRadius: 3,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                aspectRatio: 2,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        callbacks: {
                            label: function(context) {
                                return context.dataset.label + ': ' + 
                                       context.parsed.y.toLocaleString('ko-KR') + '원';
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: false,
                        ticks: {
                            callback: function(value) {
                                return value.toLocaleString('ko-KR') + '원';
                            }
                        }
                    },
                    x: {
                        ticks: {
                            maxRotation: 45,
                            minRotation: 45
                        }
                    }
                }
            }
        });
        
    } catch (error) {
        console.error('차트 생성 실패:', error);
        alert('차트를 불러오는데 실패했습니다.');
        closeChartModal();
    }
}

function closeChartModal() {
    const modal = document.getElementById('chartModal');
    modal.style.display = 'none';
    if (currentChart) {
        currentChart.destroy();
        currentChart = null;
    }
}

// Close modal when clicking outside
window.onclick = function(event) {
    const modal = document.getElementById('chartModal');
    if (event.target === modal) {
        closeChartModal();
    }
}

function displayFavorites() {
    if (favorites.length === 0) {
        favoritesContainer.innerHTML = '<p class="empty-message">관심종목이 없습니다. 검색 결과에서 ⭐를 클릭하여 추가하세요.</p>';
        return;
    }
    
    favoritesContainer.innerHTML = `
        <table class="favorites-table">
            <thead>
                <tr>
                    <th>종목코드</th>
                    <th>종목명</th>
                    <th>주가조회</th>
                    <th>최근주가</th>
                    <th>삭제</th>
                </tr>
            </thead>
            <tbody>
                ${favorites.map(stock => `
                    <tr>
                        <td class="symbol-cell">${stock.symbol}</td>
                        <td class="name-cell">${stock.name}</td>
                        <td>
                            <button class="price-btn" onclick="getStockPrice('${stock.symbol}', '${stock.name}')">
                                💰 조회
                            </button>
                        </td>
                        <td>
                            <button class="chart-btn" onclick="showStockChart('${stock.symbol}', '${stock.name}')">
                                📊 차트
                            </button>
                        </td>
                        <td>
                            <button class="delete-btn" onclick="removeFromFavorites('${stock.symbol}')">
                                ❌
                            </button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

// Load stock list when page loads
window.addEventListener('DOMContentLoaded', () => {
    loadStockList();
    loadFavorites();
});

async function searchStocks(query) {
    try {
        resultsContainer.innerHTML = '<div class="loading">검색 중...</div>';
        
        const response = await fetch(`/api/stocks/search?query=${encodeURIComponent(query)}`);
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || '검색에 실패했습니다.');
        }
        
        displayResults(data.results);
    } catch (error) {
        resultsContainer.innerHTML = `<div class="error-message">${error.message}</div>`;
    }
}

function displayResults(results) {
    if (results.length === 0) {
        resultsContainer.innerHTML = '<div class="error-message">검색 결과가 없습니다.</div>';
        return;
    }
    
    resultsContainer.innerHTML = results.map(stock => `
        <div class="stock-card">
            <div class="stock-header">
                <div class="stock-symbol">${stock.symbol}</div>
                ${stock.market ? `<div class="stock-market">${stock.market}</div>` : ''}
            </div>
            <div class="stock-name">${stock.name}</div>
            <button class="favorite-btn" onclick="addToFavorites('${stock.symbol}', '${stock.name}')">
                ⭐ 관심종목 추가
            </button>
        </div>
    `).join('');
}

// Input event for autocomplete with debounce
searchInput.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    const query = e.target.value.trim();
    
    console.log('⌨️  입력 이벤트:', query);
    
    if (query) {
        debounceTimer = setTimeout(() => {
            console.log('⏱️  디바운스 후 검색 실행');
            getAutocompleteSuggestions(query);
            searchStocks(query);
        }, 300); // 300ms debounce
    } else {
        hideAutocomplete();
    }
});

// Click outside to hide autocomplete
document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
        hideAutocomplete();
    }
});

searchButton.addEventListener('click', () => {
    const query = searchInput.value.trim();
    if (query) {
        hideAutocomplete();
        searchStocks(query);
    }
});

searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        const query = searchInput.value.trim();
        if (query) {
            hideAutocomplete();
            searchStocks(query);
        }
    }
});
