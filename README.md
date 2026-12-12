# 3GPP 6G · AI-RAN Research Wiki

3GPP와 ITU의 공식 목록에서 6G·IMT-2030 표준을 발견하고, 원본의 조항과 인용을 확인해 판별 연구 위키를 발행합니다. 기존 45개 편집 문서와 사용자의 학습 기록도 함께 조회할 수 있습니다.

## 실행

Node.js 24 이상을 사용합니다. 첫 실행에서 데이터 폴더의 `state.json`과 기본 카탈로그를 SQLite로 한 번 가져옵니다.

```sh
npm ci
npm run dev
```

프로덕션에서는 `npm run build` 후 `npm start`를 실행합니다. API 기본 주소는 `http://127.0.0.1:3001`입니다.

## 서버 수집

```sh
npm run wiki:collect -- --dry-run
npm run wiki:collect
```

첫 명령은 임시 저장소에서 기본 카탈로그와 공식 목록을 탐색해 후보와 작업 계획을 출력합니다. 두 번째 명령은 운영 데이터 폴더에서 예약 실행과 같은 발견·다운로드·분석·발행 과정을 한 번 수행합니다. 오류가 발생하면 CLI는 해당 단계를 출력하고 종료 코드 1을 반환합니다.

서버의 `.env` 또는 환경 변수에 `WIKI_LLM_MODEL`과 `WIKI_LLM_API_KEY` 또는 `OPENAI_API_KEY`를 설정합니다. OpenAI 호환 공급자의 API 주소는 `WIKI_LLM_BASE_URL`로, 추론 모델의 추론 강도는 `WIKI_LLM_REASONING_EFFORT`(예: `none`, `low`)로 설정할 수 있습니다. 모델 설정이 없으면 원본 취득까지 진행하고 해당 작업을 재시도 상태로 기록합니다.

기존 카탈로그 밖의 ITU-R M.2576-0 초판을 공식 소스에서 내려받아 OpenRouter(`deepseek/deepseek-v4.1-flash-1017`, `WIKI_LLM_REASONING_EFFORT=none`)로 27개 조항 전체를 분석하고 원문 근거 조항까지 발행하는 1차 검증을 마쳤습니다. 서버에서 `WIKI_ENABLE_RAN=1`을 설정하면 2차 신규 편입을 활성화할 수 있습니다. 2차 범위는 5G NR의 PHY, MAC, RLC, PDCP, SDAP, RRC 및 NG-U·NG-C입니다. 전체 RAN 개요서는 해당 프로토콜 조항을 추출 대상으로 삼습니다.

| 환경 변수 | 기본값 | 용도 |
| --- | --- | --- |
| `WIKI_DATA_DIR` | 저장소의 `wiki/` | DB, 원본, 인박스와 Markdown 출력 폴더 |
| `HOST` | `127.0.0.1` | Express 서버 바인딩 주소 (`100.68.160.12`, `0.0.0.0` 등) |
| `PORT` | `3001` | Express 서버 포트 |
| `WIKI_COLLECTION_INTERVAL_MS` | 21600000 | 서버 시작 시 수집한 뒤 완료 시점부터 다음 실행까지의 간격. 0은 예약 실행 중지 |
| `WIKI_ENABLE_RAN` | 0 | 1로 설정하면 예약 수집과 CLI에서 2차 RAN 프로토콜 후보를 편입 |
| `WIKI_SOURCE_REQUESTS` | 120 | 회차별 공식 메타데이터 요청 한도 |
| `WIKI_HOST_INTERVAL_MS` | 350 | 같은 공식 호스트 요청 간격 |
| `WIKI_MAX_CANDIDATES` | 12 | 회차별 판 조회 대상 수 |
| `WIKI_MAX_DOWNLOADS` | 8 | 회차별 신규 작업 등록 한도 |
| `WIKI_MAX_JOBS` | 8 | 회차별 처리 작업 수 |
| `WIKI_MODEL_REQUESTS_PER_JOB` | 128 | 원본 하나의 최대 모델 요청 수 |
| `WIKI_LLM_REASONING_EFFORT` | 미설정 | OpenAI 호환 추론 모델의 `reasoning_effort` 전달 값 (`none` 등) |
| `WIKI_LLM_TIMEOUT_MS` | 45000 | 모델 요청당 제한 시간(ms) |
| `WIKI_RETRY_MS` | 60000 | 실패 작업이 다음 회차에 재시도될 때까지의 최소 간격 |

공식 PDF·DOCX·ZIP을 직접 확보한 경우 데이터 폴더의 `drop/`에 넣고 옆에 `파일명.확장자.json`을 둡니다. 예를 들어 `report.pdf.json`은 `{"documentId":"itu-r-m2576","editionKey":"R-REP-M.2576-2026"}`입니다. 서버가 이미 파악한 공식 판이어야 합니다. 수집기는 해당 판의 공식 URL에서 받은 원본과 로컬 바이트가 일치하는지 확인합니다. 공식 원본과 취득 기록을 저장하면 일치하는 파일과 메타데이터를 `archive/`에 보관합니다. 미확인 파일은 인박스에 남습니다.

`standards.sqlite`는 작업·발행 이력·학습 메모·읽음 상태를 보관합니다. `raw/`는 SHA-256 기준 원본 저장소입니다. `docs/`, `index.md`, `log.md`는 DB에서 생성하며 출력에 실패한 경우 다음 실행에서 복구합니다. 백업할 때는 서버와 수집 CLI를 종료한 뒤 데이터 폴더 전체를 복사합니다.

특정 판의 보관 원본은 `GET /api/wiki/docs/:id/versions/:revisionId/original`에서 받을 수 있습니다. 각 판의 `originalUrl`이 이 주소를 가리킵니다. 서버는 응답 전에 SHA-256을 검증합니다.

## 위키에서 규격 읽기

문서 뷰어에서 발행 판을 선택하면 공식 상태, 비교 기준판, 추가·수정·삭제 조항과 검증된 개념·요구사항을 확인할 수 있습니다. 관계의 근거를 열면 해당 판의 인용 조항으로 이동합니다. 학습 메모와 완료 상태는 규격별로 저장됩니다. 서버 연결이 끊어지면 열린 페이지에서 마지막으로 받은 목록과 문서를 계속 읽을 수 있습니다.
