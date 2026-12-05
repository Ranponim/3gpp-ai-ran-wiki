# 3GPP 6G · AI-RAN Research Wiki

3GPP 6G 및 AI-RAN 관련 표준 문서군(3GPP AI/ML TR 25종, TS 5종, NWDAF 6종, ITU-R 7종, ITU-T 2종 = 총 45종)을 체계적으로 분류·학습하고, 문서를 드랍하면 백엔드 LLM Wiki 에이전트가 주기적으로 파싱·상관관계를 갱신하는 연구 워크벤치입니다.

## 아키텍처

- **Frontend (`src/`)**: React + TypeScript + Tailwind CSS + Three.js 3D Spatial Correlation Topology
  - **Topology & Index**: 권장 학습 순서(7단계), 5계층 3D 상관관계 토폴로지, 전체 45개 문서 필터/검색 매트릭스, 점진적 에이전트 로그
  - **Document Reader**: 좌측 규격 트리, 핵심 요약·기술 기둥·조항 아코디언, 원문 뷰어(구조·드랍 원문·`wiki/docs/*.md`·공식 아카이브 동기화), 상관관계·계보, 문서별 학습 메모
  - **LLM Wiki & Drop**: 드래그앤드랍 및 마크다운/텍스트 투입, `wiki/index.md` 및 `wiki/log.md` 실시간 뷰어
- **Backend (`server/` + `wiki/`)**: Express API + 15초 주기 Drop 감시 에이전트
  - `wiki/docs/<id>.md`: YAML Frontmatter + 구조화된 학습 마크다운
  - `wiki/index.md`: 전체 문서 마스터 인덱스
  - `wiki/log.md`: 점진적 파싱·메모·동기화 로그
  - `wiki/drop/`: `.zip`, `.docx`, `.pdf`, `.md`, `.txt`, `.html` 파일을 넣으면 15초 주기로 자동 파싱

## 실행 방법

```bash
npm install
npm run seed:wiki
npm run dev
```

프로덕션 빌드 및 단일 서버 실행:

```bash
npm run build
npm start
```
