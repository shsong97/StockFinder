# StockFinder - 개발 문서

## 프로젝트 개요
한국 주식 정보를 검색하고 관심종목을 관리할 수 있는 웹 애플리케이션

## 기술 스택
- **Backend**: Node.js, Express.js
- **Database**: SQLite (better-sqlite3)
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **Chart**: Chart.js
- **API**: Yahoo Finance API (yahoo-finance2)
- **Encoding**: iconv-lite (EUC-KR to UTF-8 변환)

## 프로젝트 구조
```
StockFinder/
├── server.js              # Express 서버 메인 파일
├── package.json           # 프로젝트 의존성 관리
├── data/
│   ├── stockfinder.db     # SQLite 데이터베이스
│   └── data_5235_20251128.csv  # 한국 주식 목록 (EUC-KR 인코딩)
├── public/
│   ├── index.html         # 메인 페이지
│   ├── app.js             # 프론트엔드 로직
│   └── styles.css         # 스타일시트
└── .github/
    └── copilot-instructions.md
```

## 주요 기능

### 1. 주식 검색
- 실시간 자동완성 기능
- 종목명 또는 종목코드로 검색
- 디바운스 적용 (300ms)

### 2. 관심종목 관리
- 관심종목 추가/삭제
- SQLite DB에 영구 저장
- 실시간 UI 업데이트

### 3. 주가 차트
- Yahoo Finance API를 통한 실시간 데이터
- 최근 6개월 주가 히스토리
- Chart.js를 이용한 인터랙티브 차트
- API 실패 시 Mock 데이터 폴백

### 4. 주가 조회
- 네이버 증권 페이지 연동
- 실시간 주가 정보 확인

## 데이터베이스 스키마

### favorites 테이블
```sql
CREATE TABLE favorites (
    symbol TEXT PRIMARY KEY,      -- 종목코드
    name TEXT NOT NULL,            -- 종목명
    added_at DATETIME DEFAULT CURRENT_TIMESTAMP  -- 추가 시간
)
```

### stocks 테이블
```sql
CREATE TABLE stocks (
    symbol TEXT PRIMARY KEY,      -- 종목코드
    name TEXT NOT NULL,            -- 종목명
    market TEXT                    -- 시장구분 (KOSPI, KOSDAQ, KONEX)
)
```

## API 엔드포인트

### 주식 목록
- `GET /api/stocks/list` - 전체 주식 목록 조회
- `GET /api/stocks/search?query={검색어}` - 주식 검색
- `GET /api/stocks/autocomplete?query={검색어}` - 자동완성 제안

### 관심종목
- `GET /api/favorites` - 관심종목 목록 조회
- `POST /api/favorites` - 관심종목 추가
  ```json
  { "symbol": "005930", "name": "삼성전자" }
  ```
- `DELETE /api/favorites/:symbol` - 관심종목 삭제

### 주가 정보
- `GET /api/stocks/:symbol/price` - 특정 종목 현재가 조회
- `GET /api/stocks/:symbol/history` - 특정 종목 히스토리 조회 (6개월)

## 데이터 소스

### 1. CSV 파일 (data_5235_20251128.csv)
- **인코딩**: EUC-KR
- **레코드 수**: 2,886개 종목
- **주요 컬럼**:
  - 단축코드 (종목코드)
  - 한글 종목명
  - 시장구분 (KOSPI, KOSDAQ, KONEX)
  
### 2. Yahoo Finance API
- 39개 주요 종목의 실시간 주가 데이터
- 주가 히스토리 데이터 (6개월)
- 종목 목록:
  - KOSPI: 삼성전자, SK하이닉스, NAVER, 현대차, LG화학 등 30개
  - KOSDAQ: 크래프톤, 에코프로비엠, 셀트리온헬스케어 등 10개

## 설치 및 실행

### 의존성 설치
```bash
npm install
```

### 주요 패키지
- express: ^4.18.2
- better-sqlite3: ^9.2.2
- yahoo-finance2: ^2.11.3
- iconv-lite: ^0.6.3
- chart.js: ^4.4.0 (CDN)

### 서버 실행
```bash
npm start
```

서버는 `http://localhost:3000`에서 실행됩니다.

## 주요 구현 사항

### CSV 데이터 로딩
```javascript
// EUC-KR 인코딩된 CSV 파일을 UTF-8로 변환하여 로드
const buffer = fs.readFileSync(csvPath);
const iconv = require('iconv-lite');
const content = iconv.decode(buffer, 'euc-kr');

// CSV 파싱 (quoted fields 처리)
const cols = line.match(/(".*?"|[^,]+)(?=\s*,|\s*$)/g) || [];
const cleanCols = cols.map(c => c.replace(/^"|"$/g, '').trim());
```

### 데이터 초기화 순서
1. CSV 파일에서 2,886개 종목 로드 → SQLite DB 저장
2. Yahoo Finance API에서 39개 주요 종목 실시간 데이터 조회
3. 메모리에 종목 데이터 캐싱 (`koreanStocks` 배열)

### 자동완성 구현
- Debounce 패턴으로 성능 최적화 (300ms)
- 입력 시마다 API 호출 최소화
- 최대 10개 결과 제한

### 차트 구현
- Yahoo Finance API 우선 사용
- API 실패 시 Mock 데이터 자동 생성
- 3일마다 데이터 포인트 샘플링 (차트 밀도 조절)

## 문제 해결 히스토리

### 1. CSV 인코딩 문제
**문제**: CSV 파일이 EUC-KR로 인코딩되어 UTF-8로 읽을 때 깨짐
**해결**: `iconv-lite` 패키지로 EUC-KR → UTF-8 변환

### 2. 관심종목 UI 미표시 문제
**문제**: 데이터베이스 스키마 불일치 (added_at 컬럼 누락)
**해결**: 기존 DB 삭제 후 올바른 스키마로 재생성

### 3. CSV 파싱 오류
**문제**: quoted fields가 있는 CSV를 단순 split으로 처리
**해결**: 정규표현식으로 quoted fields 처리

## 향후 개선 사항

### 기능
- [ ] 실시간 주가 업데이트 (WebSocket)
- [ ] 포트폴리오 관리 기능
- [ ] 알림 기능 (가격 알림)
- [ ] 사용자 인증 시스템
- [ ] 모바일 반응형 디자인 개선

### 성능
- [ ] Redis 캐싱 도입
- [ ] API 요청 배치 처리
- [ ] 데이터베이스 인덱싱 최적화
- [ ] 프론트엔드 번들링 (Webpack/Vite)

### 데이터
- [ ] 더 많은 주식 데이터 소스 추가
- [ ] 실시간 주가 API 연동 강화
- [ ] 뉴스 데이터 통합
- [ ] 재무제표 정보 추가

## 라이선스
MIT

## 개발자
StockFinder Development Team

## 마지막 업데이트
2025년 11월 28일
