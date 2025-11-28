# StockFinder
한국 주식 정보 검색 및 관심종목 관리 웹 애플리케이션

## 개요
StockFinder는 한국 주식시장의 2,886개 종목에 대한 검색, 관심종목 관리, 실시간 주가 차트 조회 기능을 제공하는 풀스택 웹 애플리케이션입니다.

## 주요 기능

### 1. 주식 검색
- **전체 종목 목록**: 2,886개 한국 주식 종목 (KOSPI, KOSDAQ, KONEX)
- **실시간 자동완성**: 입력 시 즉시 검색 결과 표시 (디바운스 300ms)
- **종목명/코드 검색**: 한글 종목명 또는 종목코드로 검색 가능
- **데이터베이스 기반 검색**: SQL LIKE 쿼리로 빠른 검색

### 2. 관심종목 관리
- **추가/삭제**: 원하는 종목을 관심종목에 추가/삭제
- **영구 저장**: SQLite 데이터베이스에 저장되어 서버 재시작 후에도 유지
- **실시간 UI 업데이트**: 추가/삭제 시 즉시 화면 반영

### 3. 주가 차트
- **Yahoo Finance 연동**: 실시간 주가 데이터
- **6개월 히스토리**: 최근 6개월 주가 추이 차트
- **인터랙티브 차트**: Chart.js 기반 확대/축소, 호버 정보 표시
- **폴백 메커니즘**: API 실패 시 Mock 데이터 자동 생성

### 4. 주가 조회
- **네이버 증권 연동**: 주가조회 버튼 클릭 시 네이버 증권 페이지 오픈
- **실시간 정보**: 네이버 증권에서 최신 주가 및 상세 정보 확인

## 기술 스택

### Backend
- **Node.js** + **Express.js**: RESTful API 서버
- **SQLite** (better-sqlite3): 경량 데이터베이스
- **Yahoo Finance API** (yahoo-finance2 v2.11.3): 실시간 주가 데이터
- **iconv-lite**: EUC-KR 인코딩 처리

### Frontend
- **Vanilla JavaScript**: 프레임워크 없는 순수 JS
- **HTML5** + **CSS3**: 반응형 웹 디자인
- **Chart.js** v4.4.0: 주가 차트 시각화

### Data Source
- **CSV 파일**: 2,886개 한국 주식 목록 (EUC-KR 인코딩)
- **Yahoo Finance**: 실시간 주가 및 히스토리 데이터

## 설치 방법

1. 의존성 설치:
```bash
npm install
```

## 실행 방법

개발 서버 시작:
```bash
npm start
```

서버가 시작되면 브라우저에서 `http://localhost:3000`으로 접속하세요.

## 프로젝트 구조

```
StockFinder/
├── server.js                 # Express 서버 (405 lines)
├── package.json              # 의존성 관리
├── README.md                 # 프로젝트 문서
├── readme_develop.md         # 개발 상세 문서
├── data/
│   ├── stockfinder.db        # SQLite 데이터베이스 (2,886 종목)
│   └── data_5235_20251128.csv # 주식 목록 CSV (EUC-KR)
├── public/
│   ├── index.html            # 메인 페이지
│   ├── app.js                # 프론트엔드 로직 (380 lines)
│   └── styles.css            # 스타일시트
└── .github/
    └── copilot-instructions.md
```

## 데이터베이스 스키마

### stocks 테이블
```sql
CREATE TABLE stocks (
    symbol TEXT PRIMARY KEY,    -- 종목코드
    name TEXT NOT NULL,          -- 종목명
    market TEXT                  -- 시장구분
);
-- 레코드 수: 2,886개
```

### favorites 테이블
```sql
CREATE TABLE favorites (
    symbol TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    added_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## API 엔드포인트

### 주식 조회
- `GET /api/stocks/list` - 전체 주식 목록 (2,886개)
- `GET /api/stocks/search?query={검색어}` - 주식 검색
- `GET /api/stocks/autocomplete?query={검색어}` - 자동완성 (최대 10개)
- `GET /api/stocks/:symbol/price` - 특정 종목 현재가
- `GET /api/stocks/:symbol/history` - 6개월 히스토리

### 관심종목
- `GET /api/favorites` - 관심종목 목록
- `POST /api/favorites` - 관심종목 추가
- `DELETE /api/favorites/:symbol` - 관심종목 삭제

## 주요 구현 특징

### 1. 하이브리드 데이터 소스
- **메모리 캐시**: Yahoo Finance 39개 주요 종목
- **데이터베이스**: 2,886개 전체 종목
- **폴백 전략**: 메모리 → DB → Mock 순서

### 2. 성능 최적화
- Debounce 패턴 (300ms)
- SQL 인덱싱
- 차트 데이터 샘플링 (3일 간격)

### 3. 에러 처리
- Yahoo Finance 실패 시 Mock 데이터
- CSV 로드 실패 시 기존 데이터 유지
- 종목 미발견 시 DB 재검색

## 개발 히스토리

1. ✅ CSV 인코딩 문제 해결 (EUC-KR → UTF-8)
2. ✅ 관심종목 DB 스키마 수정
3. ✅ 검색 성능 개선 (메모리 → DB)
4. ✅ 차트 조회 하이브리드 방식 구현

## 데이터 통계

- **전체 종목**: 2,886개
- **Yahoo Finance 실시간**: 39개
- **KOSPI**: ~800개
- **KOSDAQ**: ~1,500개
- **KONEX/기타**: ~600개

## 마지막 업데이트
2025년 11월 28일

---

📖 **자세한 개발 문서**: [readme_develop.md](readme_develop.md)
