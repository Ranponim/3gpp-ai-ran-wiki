export const coreServiceTrSpecs = [
  // 2.1 서비스 요구사항·모델 전송 (4개)
  {
    id: 'tr-22-850',
    code: 'TR 22.850',
    shortTitle: 'AI/ML 일관성 정렬',
    officialTitle: 'Study on 3GPP AI/ML Consistency Alignment',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.1 서비스 요구사항·모델 전송',
    stratum: '3gpp-core-service',
    release: 'Rel-19',
    workingGroup: 'SA1',
    status: 'Published',
    priority: 'P1',
    summary:
      'RAN, SA2, SA5, SA6 등 각 작업반에서 개별적으로 발전하던 AI/ML 용어, 모델 생명주기(LCM), 아키텍처 가정을 3GPP 전사 차원에서 일관되게 정렬(FS_AIML_CAL)하는 기준 문서.',
    whyItMatters:
      '6G AI-native 아키텍처로 가기 위해 "AI for Network"와 "Network for AI"의 용어·지표 충돌을 해소하는 우산(Umbrella) 연구다.',
    keyPillars: [
      { title: 'Cross-WG Terminology Harmonization', detail: '데이터 수집, 학습, 테스트, 배포, 추론, 모니터링 정의 통일.' },
      { title: 'AI for Network vs Network for AI', detail: '망 운용 지능화와 외부 AI 워크로드 지원 간 일관된 요구사항 프레임.' }
    ],
    clauses: [
      { section: '§4', title: 'Gap Analysis across 3GPP WGs', summary: 'RAN/SA2/SA5/SA6 간 AI/ML 정의 및 생명주기 불일치 식별.' },
      { section: '§5-6', title: 'Alignment Principles & Requirements', summary: '전사 공통 LCM 단계 및 시스템 레벨 요구사항.' }
    ],
    keyTakeaways: [
      'RAN(38.843)과 SA5(28.105), SA2(23.288) 간 동일 용어가 다르게 쓰이는 부분을 바로잡는 데 필수.'
    ],
    upstream: ['tr-38-843', 'tr-22-874'],
    downstream: ['tr-29-832'],
    related: ['ts-28-105', 'ts-23-482'],
    correlationNote: '3GPP 전 작업반의 AI/ML 정의와 LCM 개념을 통합 정렬하는 최상위 SA1 문서.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=22.850',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/22_series/22.850/',
    rawOutline: ['1-3 Scope', '4 Cross-WG AI/ML comparison', '5 Consistency gaps', '6 Consolidated requirements', '7 Conclusions'],
    rawExcerpt:
      '3GPP TR 22.850 (Rel-19): Study on 3GPP AI/ML Consistency Alignment harmonizing terminology, lifecycle management, and cross-domain assumptions across RAN, SA, and CT.'
  },
  {
    id: 'tr-22-874',
    code: 'TR 22.874',
    shortTitle: 'AI/ML 모델 전송 (Phase 1)',
    officialTitle: '5G System (5GS); Study on traffic characteristics and performance requirements for AI/ML model transfer',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.1 서비스 요구사항·모델 전송',
    stratum: '3gpp-core-service',
    release: 'Rel-18',
    workingGroup: 'SA1',
    status: 'Published',
    priority: 'P2',
    summary:
      '단말-엣지-클라우드 간 AI/ML 모델 전송, 연합학습 파라미터 교환, 분할 추론 트래픽 특성 및 대역폭·지연 KPI 요구사항을 정립한 Stage 1 연구.',
    whyItMatters:
      'TS 22.261 규범 요구사항과 TR 23.700-80(SA2) 및 TR 33.852(SA3)의 직접적 출발점.',
    keyPillars: [
      { title: 'Split AI/ML Inference Traffic', detail: '단말-서버 간 중간 특징 맵(Feature map) 전송의 초저지연·신뢰성 KPI.' },
      { title: 'Federated Learning & Model Download', detail: '수십 MB~GB 단위 모델 파라미터 업로드/다운로드 트래픽 패턴.' }
    ],
    clauses: [
      { section: '§4-5', title: 'AI/ML Operation Modes (Split, FL, Model Sharing)', summary: '3가지 대표 분산 AI/ML 운영 시나리오 정의.' },
      { section: '§6', title: 'Performance & Traffic KPIs', summary: '지연, 데이터율, 동기화 정밀도 등 Stage 1 요구사항.' }
    ],
    keyTakeaways: [
      '분할 AI(Split AI), 연합학습(FL), 모델 배포의 3대 트래픽 모델을 정의해 이후 23.700-80/82와 23.482로 이어졌다.'
    ],
    upstream: [],
    downstream: ['tr-22-876', 'tr-23-700-80', 'tr-33-852'],
    related: ['tr-22-850', 'tr-22-875'],
    correlationNote: '5GS 상의 AI/ML 모델 전송 및 분할 추론 트래픽 요구사항의 시초 문서.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=22.874',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/22_series/22.874/',
    rawOutline: ['1-3 Scope', '4 Use cases (Split inference, Model sharing, FL)', '5 Traffic characteristics', '6 Consolidated requirements'],
    rawExcerpt:
      '3GPP TR 22.874 (Rel-18): Stage 1 study analyzing traffic characteristics and KPI requirements for AI/ML model transfer, split inference, and federated learning in 5GS.'
  },
  {
    id: 'tr-22-875',
    code: 'TR 22.875',
    shortTitle: 'AI/ML Model Transfer Phase 2 (철회본)',
    officialTitle: 'Study on AI/ML Model Transfer Phase 2',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.1 서비스 요구사항·모델 전송',
    stratum: '3gpp-core-service',
    release: 'Rel-19',
    workingGroup: 'SA1',
    status: 'Withdrawn',
    priority: 'P3',
    summary:
      'AI/ML Model Transfer Phase 2 초안 작업 항목이었으나 변경 제어(Change Control) 이전 단계에서 철회(Withdrawn)되었으며, 실질 내용은 TR 22.876으로 정리되었다.',
    whyItMatters:
      '3GPP Portal 검색 시 22.875와 22.876이 함께 노출되어 혼동하기 쉽다. Withdrawn 상태임을 인지하고 실제 내용은 22.876을 참조해야 한다.',
    keyPillars: [
      { title: 'Historical Administrative Record', detail: 'Withdrawn before change control 상태 — 후속 작업이 TR 22.876에서 수행됨.' }
    ],
    clauses: [
      { section: 'Status', title: 'Withdrawn before change control', summary: '공식 표준화 트랙에서 TR 22.876으로 이관/대체됨.' }
    ],
    keyTakeaways: [
      '학습 시 중복 투자 방지를 위해 반드시 TR 22.876과 구분해 상태를 확인해야 한다.'
    ],
    upstream: ['tr-22-874'],
    downstream: ['tr-22-876'],
    related: [],
    correlationNote: 'TR 22.874 후속 Phase 2 초기 슬롯이었으나 철회되어 TR 22.876으로 이어짐.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=22.875',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/22_series/22.875/',
    rawOutline: ['Withdrawn before change control — see TR 22.876'],
    rawExcerpt:
      '3GPP TR 22.875: Study on AI/ML Model Transfer Phase 2 (Status: Withdrawn before change control; superseded by TR 22.876).'
  },
  {
    id: 'tr-22-876',
    code: 'TR 22.876',
    shortTitle: 'AI/ML Model Transfer Phase 2',
    officialTitle: 'Study on AI/ML Model Transfer Phase 2',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.1 서비스 요구사항·모델 전송',
    stratum: '3gpp-core-service',
    release: 'Rel-19',
    workingGroup: 'SA1',
    status: 'Published',
    priority: 'P2',
    summary:
      'Phase 1(22.874)을 확장하여 사이드링크(Sidelink) 기반 직접 D2D 모델/추론 공유, 다중 UE 협업 분산 학습, 동적 QoS 적응 등 고도화된 AI/ML 전송 요구사항을 다룬다.',
    whyItMatters:
      '엣지·차량·로봇 간 직접(Sidelink) AI 모델 및 특징 교환 요구사항을 다루어 6G 분산 지능 시나리오와 맞닿아 있다.',
    keyPillars: [
      { title: 'Sidelink AI/ML Sharing', detail: '근접 단말 간 직접 통신을 통한 모델 배포 및 분산 추론 결과 공유.' },
      { title: 'Collaborative & Hierarchical FL', detail: '계층적 연합학습과 동적 참여자 선택을 위한 네트워크 지원.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Phase 2 Use Cases (Sidelink, Collaborative AI)', summary: 'D2D/V2X/산업용 분산 AI 시나리오 및 트래픽 패턴.' },
      { section: '§6', title: 'Potential Requirements', summary: '사이드링크 AI 지연/신뢰성 및 리소스 관리 요구사항.' }
    ],
    keyTakeaways: [
      '22.875가 아닌 22.876이 실제 유효한 Phase 2 Stage 1 보고서다.'
    ],
    upstream: ['tr-22-874', 'tr-22-875'],
    downstream: ['tr-23-700-83'],
    related: ['tr-22-850'],
    correlationNote: 'TR 22.874의 정식 Phase 2 후속 연구(Sidelink 및 협업 AI 전송 포함).',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=22.876',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/22_series/22.876/',
    rawOutline: ['1-3 Scope', '4 Use cases', '5 Performance requirements', '6 Conclusions'],
    rawExcerpt:
      '3GPP TR 22.876 (Rel-19): Phase 2 study on AI/ML model transfer expanding to sidelink-based AI sharing and collaborative distributed learning.'
  },

  // 2.2 5GC·서비스 계층 (6개)
  {
    id: 'tr-23-700-04',
    code: 'TR 23.700-04',
    shortTitle: '5GC AI/ML 지원 Phase 2',
    officialTitle: 'Study on Core Network Enhanced Support for Artificial Intelligence (AI) / Machine Learning (ML); Phase 2',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.2 5GC·서비스 계층',
    stratum: '3gpp-core-service',
    release: 'Rel-20',
    workingGroup: 'SA2',
    status: 'Active',
    priority: 'P1',
    summary:
      'Rel-19 코어 AI 지원(23.700-84)을 확장한 Rel-20 Phase 2 연구. UE 데이터 수집 구조화, NWDAF 기반 파운데이션 모델/LLM 연계, 코어-응용 간 AI 자원·세션 조율을 다룬다.',
    whyItMatters:
      '6G 코어 네트워크의 Native AI 아키텍처로 넘어가는 Rel-20 핵심 SA2 문서다.',
    keyPillars: [
      { title: 'Structured UE Data Collection', detail: '5GC가 AI 학습/추론을 위해 UE 측 데이터 수집을 제어·조정하는 아키텍처.' },
      { title: 'Foundation Model / GenAI Support', detail: '대규모 모델·다중 모달 추론을 위한 코어 정책/세션 제어 연구.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Key Issues & Architectural Assumptions', summary: 'Phase 2 핵심 쟁점(UE 데이터 수집, FL/분할 추론 코어 제어).' },
      { section: '§6', title: 'Solutions & 5GC NF Impacts', summary: 'NWDAF, PCF, SMF, NEF, AMF 확장 솔루션 비교.' }
    ],
    keyTakeaways: [
      'TR 23.700-84(Phase 1) → TR 23.700-04(Phase 2, Rel-20)로 이어지는 5GC AI 지원의 최신 단계다.'
    ],
    upstream: ['tr-23-700-84', 'ts-23-288'],
    downstream: ['tr-29-832'],
    related: ['tr-33-785', 'tr-38-745'],
    correlationNote: '5GC AI/ML 지원 Phase 2(Rel-20) 연구로서, 보안 대응 문서 TR 33.785와 짝을 이룬다.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=23.700-04',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/23_series/23.700-04/',
    rawOutline: ['1-3 Scope', '4 Architectural assumptions', '5 Key issues', '6 Solutions', '7 Evaluation & Conclusions'],
    rawExcerpt:
      '3GPP TR 23.700-04 (Rel-20): Phase 2 SA2 study on 5GC enhanced support for AI/ML, covering structured UE data collection, federated/split AI coordination, and next-gen model support.'
  },
  {
    id: 'tr-23-700-80',
    code: 'TR 23.700-80',
    shortTitle: '5GS의 AI/ML 기반 서비스 지원',
    officialTitle: 'Study on 5G system support for AI/ML-based services',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.2 5GC·서비스 계층',
    stratum: '3gpp-core-service',
    release: 'Rel-18',
    workingGroup: 'SA2',
    status: 'Published',
    priority: 'P2',
    summary:
      'TR 22.874의 요구사항을 받아 5G 시스템(5GS) 아키텍처가 외부 AI/ML 기반 서비스(모델 전송, 분할 추론, 연합학습)를 QoS·정책·트래픽 인지 측면에서 어떻게 지원할지 최초로 연구한 SA2 문서.',
    whyItMatters:
      '5GS가 단순 비트 파이프를 넘어 AI 워크로드 특화 QoS/멤버 선택을 지원하도록 한 Rel-18 SA2 기초 연구다.',
    keyPillars: [
      { title: 'FL Member Selection Assistance', detail: '5GC/NWDAF가 배터리·무선 품질·위치 조건에 맞는 FL 참여 UE 후보를 AF에 추천.' },
      { title: 'Split AI QoS & Policy Assistance', detail: '중간 계층 전송 지연에 따른 5QI/QoS 흐름 동적 조정.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Key Issues for 5GS AI/ML Support', summary: 'FL 참여자 필터링, 모델 전송 시간 윈도우, NEF/AF 연동.' },
      { section: '§6', title: 'Architectural Solutions', summary: 'TS 23.501/23.502/23.288 반영을 위한 아키텍처 개선안.' }
    ],
    keyTakeaways: [
      'Rel-18 23.700-80을 시작으로 Rel-19 23.700-84, Rel-20 23.700-04로 코어망 지원이 계승된다.'
    ],
    upstream: ['tr-22-874'],
    downstream: ['tr-23-700-84', 'ts-29-530'],
    related: ['tr-23-700-82'],
    correlationNote: 'TR 22.874를 5GS Stage 2 아키텍처로 번역한 최초의 SA2 AI/ML 서비스 지원 연구.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=23.700-80',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/23_series/23.700-80/',
    rawOutline: ['1-3 Scope', '4 Architectural assumptions', '5 Key issues', '6 Solutions', '7 Conclusions'],
    rawExcerpt:
      '3GPP TR 23.700-80 (Rel-18): SA2 study on 5G system support for AI/ML-based services such as federated learning member selection, model distribution, and split inference QoS.'
  },
  {
    id: 'tr-23-700-82',
    code: 'TR 23.700-82',
    shortTitle: '애플리케이션 계층 AI/ML 지원',
    officialTitle: 'Study on application layer support for AI/ML services',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.2 5GC·서비스 계층',
    stratum: '3gpp-core-service',
    release: 'Rel-19',
    workingGroup: 'SA6',
    status: 'Published',
    priority: 'P2',
    summary:
      'SEAL(Service Enabler Architecture Layer) 위에서 AI/ML Enablement(AIMLE) 서비스를 어떻게 설계할지 연구하여 TS 23.482 표준 제정을 이끈 SA6 보고서.',
    whyItMatters:
      '애플리케이션 레벨에서 모델 관리, FL 오케스트레이션, 분할 추론 세션을 추상화하는 구조를 이해하는 데 필수적이다.',
    keyPillars: [
      { title: 'AIMLE Functional Model', detail: 'AIMLE-S/C와 VAL 서버 간 응용 계층 활성화 구조.' },
      { title: '5GS / Edge Exposure Integration', detail: 'NEF/CAPIF/EDGEAPP(EEL)과의 연동 패턴.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Application Layer Key Issues', summary: 'FL 참여 조정, 모델 버전/성능 관리, 분할 추론 전환.' },
      { section: '§6', title: 'Candidate Architecture & Solutions', summary: 'TS 23.482 규범화의 기반이 된 솔루션 모음.' }
    ],
    keyTakeaways: [
      '이 연구의 결론이 그대로 TS 23.482(Stage 2), TS 24.560 & 29.482(Stage 3)로 규범화되었다.'
    ],
    upstream: ['tr-22-874'],
    downstream: ['ts-23-482', 'tr-23-700-83'],
    related: ['tr-23-700-80'],
    correlationNote: 'SA6 AIMLE 규범 표준 TS 23.482를 탄생시킨 모체 연구 보고서.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=23.700-82',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/23_series/23.700-82/',
    rawOutline: ['1-3 Scope', '4 Key issues', '5 Architecture', '6 Solutions', '7 Conclusions'],
    rawExcerpt:
      '3GPP TR 23.700-82 (Rel-19): SA6 study on application layer enablement for AI/ML services over SEAL, leading directly to TS 23.482.'
  },
  {
    id: 'tr-23-700-83',
    code: 'TR 23.700-83',
    shortTitle: '애플리케이션 계층 AI/ML 지원 Phase 2',
    officialTitle: 'Study on application layer support for AI/ML services Phase 2',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.2 5GC·서비스 계층',
    stratum: '3gpp-core-service',
    release: 'Rel-20',
    workingGroup: 'SA6',
    status: 'Active',
    priority: 'P2',
    summary:
      'TS 23.482를 확장하는 Rel-20 Phase 2 연구. 다중 모델 협업, UE 이동성/로밍 중 AIMLE 연속성, 성능 모니터링 고도화, 사이드링크/엣지 연계 시나리오를 다룬다.',
    whyItMatters:
      '응용 계층 AI 서비스가 로밍과 엣지 재배치 상황에서도 끊김 없이 추론/학습을 유지하도록 고도화하는 최신 SA6 연구다.',
    keyPillars: [
      { title: 'AIMLE Mobility & Roaming', detail: 'UE 이동·엣지 서버 전환 시 분할 추론 및 FL 세션 연속성 보장.' },
      { title: 'Performance Monitoring & Model Switching', detail: '추론 지연/정확도 임계치 기반 동적 모델 교체.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Phase 2 Key Issues', summary: 'VAL UE 로밍, 다중 AIMLE 서버 협업, 동적 분할 지점 변경.' },
      { section: '§6', title: 'Architectural Enhancements', summary: 'TS 23.482 Phase 2 개정안 도출.' }
    ],
    keyTakeaways: [
      'SA6 AIMLE의 Rel-20 확장 방향을 보여주며, 보안 측면의 TR 33.786과 연계된다.'
    ],
    upstream: ['ts-23-482', 'tr-23-700-82', 'tr-22-876'],
    downstream: [],
    related: ['tr-33-786'],
    correlationNote: 'TS 23.482(AIMLE)의 Rel-20 Phase 2 확장 연구.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=23.700-83',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/23_series/23.700-83/',
    rawOutline: ['1-3 Scope', '4 Key issues', '5 Solutions', '6 Conclusions'],
    rawExcerpt:
      '3GPP TR 23.700-83 (Rel-20): Phase 2 SA6 study enhancing application layer AIMLE services for mobility, roaming, and performance monitoring.'
  },
  {
    id: 'tr-23-700-84',
    code: 'TR 23.700-84',
    shortTitle: '5GC AI/ML 지원 (Phase 1)',
    officialTitle: 'Study on Core Network Enhanced Support for Artificial Intelligence (AI) / Machine Learning (ML)',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.2 5GC·서비스 계층',
    stratum: '3gpp-core-service',
    release: 'Rel-19',
    workingGroup: 'SA2',
    status: 'Published',
    priority: 'P1',
    summary:
      '5GC 및 NWDAF가 외부/내부 AI/ML 학습·추론을 더 정밀하게 지원하도록 수직 연합학습(VFL), 혼잡·세션 정책 최적화, 모델 전달 보조 및 UE 측 데이터 수집 연계를 다룬 Rel-19 SA2 연구.',
    whyItMatters:
      'Rel-18(23.700-80)에서 Rel-20(23.700-04)으로 넘어가는 핵심 가교이며, 5GC 내 AI-RAN/코어 협업을 이해하는 핵심 문서다.',
    keyPillars: [
      { title: 'Vertical Federated Learning (VFL) Support', detail: '5GC와 AF가 서로 다른 특징 공간(Feature)을 가진 VFL 학습을 조율.' },
      { title: 'Network Assistance for Split AI & FL', detail: 'PCF/SMF/NWDAF 협업을 통한 학습 트래픽 정책 및 배경 전송 스케줄링.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Key Issues (VFL, Model Transfer, Analytics)', summary: '수직 연합학습, 모델 성능 피드백, 코어 자원 최적화.' },
      { section: '§6', title: 'Solutions & Normative Impacts', summary: 'TS 23.288, TS 23.501/502 및 TS 29.530 반영 방안.' }
    ],
    keyTakeaways: [
      '보안 측면의 TR 33.784와 1:1 대응하는 SA2 아키텍처 문서다.'
    ],
    upstream: ['tr-23-700-80', 'ts-23-288'],
    downstream: ['tr-23-700-04', 'ts-29-530'],
    related: ['tr-33-784'],
    correlationNote: '5GC AI/ML 강화 지원의 Rel-19 SA2 기준 연구.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=23.700-84',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/23_series/23.700-84/',
    rawOutline: ['1-3 Scope', '4 Architectural assumptions', '5 Key issues', '6 Solutions', '7 Conclusions'],
    rawExcerpt:
      '3GPP TR 23.700-84 (Rel-19): SA2 study on core network enhanced support for AI/ML including Vertical Federated Learning, QoS/policy coordination, and NWDAF enhancements.'
  },
  {
    id: 'tr-29-832',
    code: 'TR 29.832',
    shortTitle: '6G AI 프로토콜',
    officialTitle: 'Study on the Protocol for Artificial Intelligence in 6G',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.2 5GC·서비스 계층',
    stratum: '3gpp-core-service',
    release: 'Rel-20',
    workingGroup: 'CT3',
    status: 'Draft',
    priority: 'P1',
    summary:
      '6G 환경에서 네이티브 AI 및 다중 에이전트/분산 AI 엔티티 간 통신·제어·데이터 교환을 위한 새로운 프로토콜 요구사항과 아키텍처 방향을 탐색하는 Rel-20 CT3 Draft 연구.',
    whyItMatters:
      '문서 제목에 "6G"와 "AI Protocol"이 직접 명시된 최전선 Rel-20 Draft 문서로, 향후 6G Core/Service 프로토콜 방향을 가늠할 수 있다.',
    keyPillars: [
      { title: '6G AI-Native Protocol Stack', detail: '기존 HTTP/2 SBA를 넘어 에이전트 간 협업·컨텍스트·모델 시맨틱 전송을 지원하는 프로토콜 연구.' },
      { title: 'Multi-Agent & Distributed AI Signaling', detail: 'RAN-Edge-Core 간 분산 AI 에이전트 디스커버리 및 제어 평면 통합.' }
    ],
    clauses: [
      { section: '§4', title: '6G AI Protocol Scenarios & Requirements', summary: '네이티브 AI 추론/학습/에이전트 통신 프로토콜 요구사항.' },
      { section: '§5', title: 'Protocol Candidates & Transport Bindings', summary: '시그널링 효율성과 저지연 모델/텐서 교환 메커니즘 검토.' }
    ],
    keyTakeaways: [
      '현재 Draft 상태이므로 백엔드 에이전트 파싱 시 버전 갱신(Draft → Approved) 추적이 가장 중요한 문서 중 하나다.'
    ],
    upstream: ['tr-22-850', 'tr-23-700-04', 'tr-38-745', 'itu-r-m2160'],
    downstream: [],
    related: ['ts-29-530', 'ts-29-482'],
    correlationNote: 'Rel-20에서 6G AI 프로토콜 자체를 전담 연구하는 유일한 CT 계열 Draft TR.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=29.832',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/29_series/29.832/',
    rawOutline: ['1 Scope', '2 References', '3 Definitions', '4 Scenarios for AI protocol in 6G', '5 Protocol evaluations (Draft)'],
    rawExcerpt:
      '3GPP TR 29.832 (Rel-20, Draft): CT3 study exploring protocol architectures, agent communication, and native AI signaling frameworks for 6G systems.'
  },

  // 2.3 미디어 서비스 (2개)
  {
    id: 'tr-26-847',
    code: 'TR 26.847',
    shortTitle: '5G 미디어 서비스 AI/ML 평가',
    officialTitle: 'Evaluation of Artificial Intelligence and Machine learning in 5G media services',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.3 미디어 서비스',
    stratum: '3gpp-core-service',
    release: 'Rel-18 / Rel-19',
    workingGroup: 'SA4',
    status: 'Published',
    priority: 'P3',
    summary:
      '5G 미디어 스트리밍·XR·미디어 처리에서 AI/ML 기반 코덱, 분할 추론(Split rendering/inference), 모델 압축 전송의 실제 성능과 타당성을 평가한 SA4 보고서.',
    whyItMatters:
      'AI 모델이 실제 미디어/XR 트래픽 파이프라인(5G Media Streaming)에서 어떤 지연/대역폭/화질 트레이드오프를 보이는지 정량 평가한다.',
    keyPillars: [
      { title: 'Media Split Inference Benchmarks', detail: 'XR·비디오 객체 인식 및 초해상도 처리의 단말-엣지 분할 연산 평가.' },
      { title: 'Compressed Model Delivery', detail: 'MPEG NN-Codec 등과 연계한 신경망 모델 압축·전송 효율 검증.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Evaluation Methodology & Testbeds', summary: '미디어 AI 워크로드 평가 지표 및 시뮬레이션 조건.' },
      { section: '§6', title: 'Performance Results', summary: '모델 전송 오버헤드 대비 체감 화질(QoE) 개선 결과.' }
    ],
    keyTakeaways: [
      'TR 26.927(유스케이스/아키텍처)의 평가 결과를 담은 자매 문서다.'
    ],
    upstream: ['tr-26-927'],
    downstream: [],
    related: ['tr-22-874', 'ts-23-482'],
    correlationNote: 'TR 26.927에서 도출된 5G 미디어 AI/ML 시나리오의 실증 평가 보고서.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=26.847',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/26_series/26.847/',
    rawOutline: ['1-3 Scope', '4 Evaluation setup', '5 Media AI/ML use case results', '6 Conclusions'],
    rawExcerpt:
      '3GPP TR 26.847: SA4 evaluation report measuring feasibility, split inference latency, and compressed model transfer metrics in 5G media services.'
  },
  {
    id: 'tr-26-927',
    code: 'TR 26.927',
    shortTitle: '5G 미디어 서비스 AI/ML 연구',
    officialTitle: 'Study on Artificial Intelligence and Machine learning in 5G media services',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.3 미디어 서비스',
    stratum: '3gpp-core-service',
    release: 'Rel-18',
    workingGroup: 'SA4',
    status: 'Published',
    priority: 'P3',
    summary:
      '5G 미디어 서비스(비디오 품질 향상, AI 기반 적응형 스트리밍, XR 렌더링, 미디어 분석)에 AI/ML을 적용하기 위한 유스케이스, 아키텍처 및 5GMS/엣지 연계를 정의한 SA4 보고서.',
    whyItMatters:
      '고대역폭 미디어/XR 트래픽이 6G AI-RAN 슬라이싱 및 엣지 추론과 어떻게 결합되는지 보여준다.',
    keyPillars: [
      { title: '5GMS AI/ML Architecture', detail: '5G Media Streaming 아키텍처 내 AF/AS/UE 간 AI 모델 및 추론 데이터 연동.' },
      { title: 'Media Quality & Split Rendering', detail: '초해상도, 지능형 ABR, 객체 추적 등 미디어 특화 AI 유스케이스.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Use Cases & Gaps', summary: '미디어 전송·처리·XR 분야 AI/ML 유스케이스 정리.' },
      { section: '§6', title: 'Architecture & Potential Normative Work', summary: '5GMS 확장 포인트 및 평가 과제(→ 26.847).' }
    ],
    keyTakeaways: [
      '26.927(개념/유스케이스) → 26.847(정량 평가) 순서로 읽으면 SA4 미디어 AI 흐름이 잡힌다.'
    ],
    upstream: ['tr-22-874'],
    downstream: ['tr-26-847'],
    related: ['tr-23-700-82'],
    correlationNote: '5G 미디어 서비스 AI/ML 통합의 기초 연구(TR 26.847의 선행 문서).',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=26.927',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/26_series/26.927/',
    rawOutline: ['1-3 Scope', '4 Use cases', '5 Architecture considerations', '6 Gap analysis and conclusions'],
    rawExcerpt:
      '3GPP TR 26.927 (Rel-18): SA4 study exploring AI/ML use cases, split rendering, and architecture integration in 5G media services.'
  },

  // 2.4 관리·오케스트레이션 (3개)
  {
    id: 'tr-28-858',
    code: 'TR 28.858',
    shortTitle: 'AI/ML 관리 Phase 2',
    officialTitle: 'Study on Artificial Intelligence / Machine Learning (AI/ML) management phase 2',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.4 관리·오케스트레이션',
    stratum: 'nwdaf-security',
    release: 'Rel-19',
    workingGroup: 'SA5',
    status: 'Published',
    priority: 'P2',
    summary:
      'Rel-18(TR 28.908) 이후의 SA5 AI/ML 관리 Phase 2 연구. 분산 학습(연합학습) 관리, 생성형 AI(GenAI) 관리, 다중 도메인 MLOps 및 모델 성능 저하 대응을 다룬다.',
    whyItMatters:
      'TS 28.105의 Rel-19 고도화 근거가 되는 문서로, AI-RAN과 코어의 모델 관리 자동화를 이해하는 데 중요하다.',
    keyPillars: [
      { title: 'Federated Learning & Distributed MLOps', detail: '분산 노드 간 연합학습 오케스트레이션 관리 서비스.' },
      { title: 'GenAI & Foundation Model Management', detail: '네트워크 관리에 생성형 AI/파운데이션 모델을 적용할 때의 거버넌스.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Phase 2 Use Cases & Requirements', summary: '연합학습 관리, 모델 드리프트 자동 치유, GenAI 기반 의도 관리.' },
      { section: '§6', title: 'Solutions for TS 28.105', summary: 'NRM/MnS 확장 솔루션 정의.' }
    ],
    keyTakeaways: [
      '28.908(Phase 1) → 28.858(Phase 2) → 28.882(Phase 3)로 이어지는 SA5 MLOps 로드맵의 중간 축.'
    ],
    upstream: ['tr-28-908'],
    downstream: ['ts-28-105', 'tr-28-882'],
    related: ['tr-28-877', 'tr-38-743'],
    correlationNote: 'SA5 AI/ML 관리 Phase 2 연구로서 TS 28.105 Rel-19 확장을 직접 도출.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=28.858',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/28_series/28.858/',
    rawOutline: ['1-3 Scope', '4 Use cases', '5 Requirements', '6 Solutions', '7 Conclusions'],
    rawExcerpt:
      '3GPP TR 28.858 (Rel-19): SA5 Phase 2 study on AI/ML management covering federated learning management, GenAI/LLM operations, and closed-loop MLOps.'
  },
  {
    id: 'tr-28-882',
    code: 'TR 28.882',
    shortTitle: 'AI/ML 관리 Phase 3',
    officialTitle: 'Study on Artificial Intelligence / Machine Learning (AI/ML) management Phase 3',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.4 관리·오케스트레이션',
    stratum: 'nwdaf-security',
    release: 'Rel-20',
    workingGroup: 'SA5',
    status: 'Active',
    priority: 'P2',
    summary:
      'Rel-20 SA5 AI/ML 관리 Phase 3 연구. AI 모델 학습/추론의 에너지 효율·지속가능성 관리, 에이전틱(Agentic) 자율 망 연동, RAN-Core 통합 폐쇄 루프 자동화를 다룬다.',
    whyItMatters:
      'Rel-20 TR 38.745(AI-RAN Phase 3) 및 TR 23.700-04(5GC Phase 2)와 보조를 맞추는 최신 Rel-20 OAM 관리 문서다.',
    keyPillars: [
      { title: 'AI Sustainability & Energy-Aware MLOps', detail: 'AI 학습·추론 자체가 소모하는 컴퓨팅 에너지 대비 망 절감 이득 관리.' },
      { title: 'Autonomous Network & Cross-Domain Loop', detail: 'Intent-based 관리와 다중 AI 에이전트 간 충돌 해소.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Phase 3 Scenarios & Energy KPIs', summary: '에너지 인지 AI 관리 및 교차 도메인 자동화 요구사항.' },
      { section: '§6', title: 'NRM & MnS Enhancements', summary: 'Rel-20 TS 28.105 반영을 위한 아키텍처 솔루션.' }
    ],
    keyTakeaways: [
      'AI-RAN에서 GPU/컴퓨트 전력 소모와 무선 에너지 절감의 균형을 다루는 관리 관점의 최신 문서.'
    ],
    upstream: ['tr-28-858', 'ts-28-105'],
    downstream: [],
    related: ['tr-38-745', 'tr-23-700-04'],
    correlationNote: 'Rel-20 AI/ML 관리·지속가능성·자율망 오케스트레이션 Phase 3 연구.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=28.882',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/28_series/28.882/',
    rawOutline: ['1-3 Scope', '4 Use cases', '5 Requirements', '6 Solutions', '7 Conclusions'],
    rawExcerpt:
      '3GPP TR 28.882 (Rel-20): Phase 3 SA5 study on AI/ML management addressing energy-aware ML operations, sustainability metrics, and cross-domain autonomous loops.'
  },
  {
    id: 'tr-28-908',
    code: 'TR 28.908',
    shortTitle: 'AI/ML 관리 (Phase 1)',
    officialTitle: 'Study on Artificial Intelligence/Machine Learning (AI/ ML) management',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.4 관리·오케스트레이션',
    stratum: 'nwdaf-security',
    release: 'Rel-18',
    workingGroup: 'SA5',
    status: 'Published',
    priority: 'P2',
    summary:
      '3GPP OAM 시스템 내에서 AI/ML 모델 학습, 데이터 준비, 검증, 배포, 추론 및 성능 감시의 폐쇄 루프 생명주기 개념을 최초로 정립한 SA5 Rel-18 기초 연구.',
    whyItMatters:
      '규범 표준 TS 28.105의 직접적인 출발점이다.',
    keyPillars: [
      { title: 'Closed-Loop ML Lifecycle', detail: 'Data Collection → Training → Testing → Deployment → Inference → Monitoring 순환 구조.' },
      { title: 'Management Capabilities (MnS)', detail: 'RAN/CN 도메인별 AI 모델 관리 서비스 기본 요구사항.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Concepts & Use Cases', summary: '학습 관리, 추론 관리, 정확도 감시 유스케이스.' },
      { section: '§6', title: 'Solutions', summary: 'TS 28.105로 이어진 초기 관리 아키텍처.' }
    ],
    keyTakeaways: [
      'SA5 AI/ML 관리 시리즈(28.908 → 28.858 → 28.882 → TS 28.105)의 원형 문서.'
    ],
    upstream: [],
    downstream: ['ts-28-105', 'tr-28-858'],
    related: ['tr-28-864'],
    correlationNote: 'TS 28.105의 초석을 놓은 Rel-18 SA5 AI/ML 관리 기초 연구.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=28.908',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/28_series/28.908/',
    rawOutline: ['1-3 Scope', '4 Overview', '5 Use cases and requirements', '6 Solutions', '7 Conclusions'],
    rawExcerpt:
      '3GPP TR 28.908 (Rel-18): Foundational SA5 study establishing closed-loop AI/ML lifecycle management concepts that formed TS 28.105.'
  },

  // 2.5 AI/ML 보안·프라이버시 (5개)
  {
    id: 'tr-33-784',
    code: 'TR 33.784',
    shortTitle: '5GC AI/ML 지원 보안',
    officialTitle: 'Study on security aspects of core network enhanced support for Artificial Intelligence/Machine Learning (AI/ML)',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.5 AI/ML 보안·프라이버시',
    stratum: 'nwdaf-security',
    release: 'Rel-19',
    workingGroup: 'SA3',
    status: 'Published',
    priority: 'P2',
    summary:
      'TR 23.700-84의 코어망 AI/ML 강화 지원 기능에 대응하는 SA3 보안 연구. 수직 연합학습(VFL) 데이터 프라이버시, LCS 기반 모델 보조 보안, AF-5GC 간 모델/파라미터 교환 보안을 다룬다.',
    whyItMatters:
      '5GC가 외부 AF와 AI/ML 협업(특히 VFL 및 데이터 노출)을 할 때 가입자 프라이버시와 모델 기밀성을 지키는 방안을 제시한다.',
    keyPillars: [
      { title: 'VFL Privacy & Alignment Security', detail: '수직 연합학습 시 5GC와 AF 간 ID 정렬 및 그래디언트 역추적 방지.' },
      { title: 'Core Model Exchange Protection', detail: 'NEF/NWDAF 경유 모델 및 분석 데이터 접근 제어.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Security Threats & Key Issues', summary: 'VFL, LCS 기반 AI 지원, 멤버 선택 시 정보 유출 위협.' },
      { section: '§6', title: 'Security Solutions', summary: '암호화·익명화 및 OAuth2/SBI 기반 인가 절차.' }
    ],
    keyTakeaways: [
      'SA2 TR 23.700-84와 짝을 이루어 읽어야 코어 AI 기능과 보안 대책이 함께 보인다.'
    ],
    upstream: ['tr-23-700-84', 'tr-33-898'],
    downstream: ['tr-33-785'],
    related: ['ts-33-521', 'tr-33-877'],
    correlationNote: 'TR 23.700-84의 보안 대응 문서로, 이후 Rel-20 TR 33.785로 확장됨.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=33.784',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/33_series/33.784/',
    rawOutline: ['1-3 Scope', '4 Key issues', '5 Security solutions', '6 Conclusions'],
    rawExcerpt:
      '3GPP TR 33.784 (Rel-19): SA3 security study companion to TR 23.700-84 addressing Vertical Federated Learning privacy, LCS data protection, and 5GC AI/ML exposure security.'
  },
  {
    id: 'tr-33-785',
    code: 'TR 33.785',
    shortTitle: '5GC AI/ML 지원 보안 Phase 2',
    officialTitle: 'Study on security for core network enhanced support for Artificial Intelligence (AI) / Machine Learning (ML) phase 2',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.5 AI/ML 보안·프라이버시',
    stratum: 'nwdaf-security',
    release: 'Rel-20',
    workingGroup: 'SA3',
    status: 'Active',
    priority: 'P2',
    summary:
      'Rel-20 TR 23.700-04(5GC AI 지원 Phase 2)의 보안 대응 연구. UE 측 구조화된 데이터 수집 보안, 5GC 기반 모델 노출 안전성, 프라이버시 강화 학습(PET) 적용을 다룬다.',
    whyItMatters:
      '6G 준비 단계인 Rel-20에서 단말 데이터 수집과 파운데이션 모델 연계 시의 보안/프라이버시 기준을 수립한다.',
    keyPillars: [
      { title: 'UE Data Collection Security', detail: 'UE로부터 학습/추론용 구조화 데이터를 수집할 때의 동의·익명화·무결성 보호.' },
      { title: 'Phase 2 Model Exposure Guardrails', detail: '모델 역공학(Inversion) 및 멤버십 추론 공격 완화.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Phase 2 Security Key Issues', summary: 'UE 데이터 수집, 크로스 도메인 모델 공유 보안 쟁점.' },
      { section: '§6', title: 'Proposed Security Mechanisms', summary: 'Rel-20 규격 반영 보안 솔루션.' }
    ],
    keyTakeaways: [
      'SA2의 TR 23.700-04와 동시 진행되는 Rel-20 코어 AI 보안 핵심 문서.'
    ],
    upstream: ['tr-33-784', 'tr-23-700-04'],
    downstream: [],
    related: ['tr-33-786'],
    correlationNote: 'TR 23.700-04(Rel-20 Phase 2)의 SA3 보안 연구.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=33.785',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/33_series/33.785/',
    rawOutline: ['1-3 Scope', '4 Key issues', '5 Security solutions', '6 Conclusions'],
    rawExcerpt:
      '3GPP TR 33.785 (Rel-20): Phase 2 SA3 study addressing security and privacy for enhanced 5GC AI/ML support including structured UE data collection.'
  },
  {
    id: 'tr-33-786',
    code: 'TR 33.786',
    shortTitle: 'AIML Enablement Service 보안',
    officialTitle: 'Study on Artificial Intelligence Machine Learning (AIML) enablement service security',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.5 AI/ML 보안·프라이버시',
    stratum: 'nwdaf-security',
    release: 'Rel-20',
    workingGroup: 'SA3',
    status: 'Active',
    priority: 'P2',
    summary:
      'SA6의 AIML Enablement Service(TS 23.482 / TR 23.700-83)에 대한 보안·인증·인가 메커니즘을 연구하는 Rel-20 SA3 문서.',
    whyItMatters:
      '응용 계층에서 연합학습 참여자 인증, 분할 추론 세션 보호, SEAL 기반 AIMLE API 보안 인가를 담당한다.',
    keyPillars: [
      { title: 'AIMLE Authentication & Authorization', detail: 'SEAL 보안 베이스라인(TS 33.434)을 활용한 AIMLE-C/S 및 VAL 서버 간 상호 인증.' },
      { title: 'Split Inference & FL Security', detail: '중간 특징 텐서 및 로컬 모델 업데이트 전송 보안.' }
    ],
    clauses: [
      { section: '§4-5', title: 'AIMLE Security Requirements & Key Issues', summary: 'FL 참여 위장 방지, 모델 접근 인가, 로밍 시 보안.' },
      { section: '§6', title: 'Security Solutions', summary: 'SEAL 기반 보안 프로파일 및 토큰 인가 절차.' }
    ],
    keyTakeaways: [
      'TS 23.482 / TS 24.560 / TS 29.482를 실제 배치할 때 필수적인 보안 동반 문서.'
    ],
    upstream: ['ts-23-482', 'tr-23-700-83'],
    downstream: [],
    related: ['ts-24-560', 'tr-33-785'],
    correlationNote: 'SA6 AIMLE 아키텍처(TS 23.482)의 보안 인증·인가를 담당하는 SA3 연구.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=33.786',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/33_series/33.786/',
    rawOutline: ['1-3 Scope', '4 Key issues', '5 Security solutions', '6 Conclusions'],
    rawExcerpt:
      '3GPP TR 33.786 (Rel-20): SA3 study on authentication, authorization, and data protection for AIML Enablement (AIMLE) services over SEAL.'
  },
  {
    id: 'tr-33-852',
    code: 'TR 33.852',
    shortTitle: 'AI/ML 모델 전송 보안 연구',
    officialTitle: 'Study on traffic characteristics and performance requirements for AI/ML model transfer in 5G Systems (5GS)',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.5 AI/ML 보안·프라이버시',
    stratum: 'nwdaf-security',
    release: 'Rel-18',
    workingGroup: 'SA3',
    status: 'Draft',
    priority: 'P3',
    summary:
      '5GS 상에서 AI/ML 모델 전송 및 트래픽 특성 요구사항에 수반되는 보안·성능 트레이드오프를 다룬 SA3 Draft 문서(TR 22.874와 동명 제목 주의).',
    whyItMatters:
      '모델 전송 암호화/무결성 검증 시 발생하는 지연 및 대역폭 오버헤드 관점에서 TR 22.874와 구분해 추적할 필요가 있다.',
    keyPillars: [
      { title: 'Model Transfer Security Overhead', detail: '대용량 모델 배포 및 저지연 분할 추론 트래픽에서의 보안 메커니즘 영향.' }
    ],
    clauses: [
      { section: '§4', title: 'Draft Security Aspects of Model Transfer', summary: '모델 전송 무결성·기밀성 및 성능 요구사항과의 균형(Draft).' }
    ],
    keyTakeaways: [
      'Portal 기준 Draft 상태이며, 제목이 TR 22.874와 거의 동일하므로 시리즈 번호(33 vs 22)로 명확히 구별해야 한다.'
    ],
    upstream: ['tr-22-874'],
    downstream: [],
    related: ['tr-33-898', 'tr-33-877'],
    correlationNote: 'TR 22.874의 모델 전송 요구사항과 맞물린 SA3 보안 Draft 문서.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=33.852',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/33_series/33.852/',
    rawOutline: ['1-3 Scope (Draft)', '4 Model transfer security considerations'],
    rawExcerpt:
      '3GPP TR 33.852 (Draft): SA3 study associated with security aspects of AI/ML model transfer traffic and performance requirements in 5GS.'
  },
  {
    id: 'tr-33-898',
    code: 'TR 33.898',
    shortTitle: 'AI/ML 서비스 보안·프라이버시',
    officialTitle: 'Study on security and privacy of Artificial Intelligence/Machine Learning (AI/ML)-based services and applications in 5G',
    body: '3GPP',
    docType: 'TR',
    category: 'service-5gc-tr',
    subCategory: '2.5 AI/ML 보안·프라이버시',
    stratum: 'nwdaf-security',
    release: 'Rel-18',
    workingGroup: 'SA3',
    status: 'Published',
    priority: 'P2',
    summary:
      '5G 시스템에서 AI/ML 기반 서비스 및 애플리케이션(NWDAF, FL, 모델 전송 포함)의 전반적인 보안 위협과 개인정보 프라이버시 요구사항을 정립한 Rel-18 SA3 기반 보고서.',
    whyItMatters:
      '3GPP 서비스·코어 계층 AI 보안의 최초 종합 기준 문서로, 이후 33.784/33.785/33.786의 토대가 되었다.',
    keyPillars: [
      { title: 'Baseline Threat Taxonomy', detail: '학습 데이터 유출, 모델 변조, FL 악성 참여자, 추론 프라이버시 침해 분류.' },
      { title: '5GC & AF Trust Boundaries', detail: '네트워크 내부 AI(NWDAF)와 외부 AF 간 신뢰 경계 및 데이터 최소화 원칙.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Security & Privacy Key Issues', summary: 'FL 참여 인증, 모델 기밀성, NWDAF 데이터 프라이버시.' },
      { section: '§6', title: 'Solutions & Recommendations', summary: 'TS 33.501 반영 및 후속 연구 권고사항.' }
    ],
    keyTakeaways: [
      'RAN 보안의 TR 33.877과 나란히 놓이는 서비스/코어 AI 보안의 출발점 문서.'
    ],
    upstream: ['tr-23-700-80', 'ts-23-288'],
    downstream: ['tr-33-784'],
    related: ['tr-33-877', 'tr-33-852'],
    correlationNote: '5G AI/ML 서비스 전반의 보안·프라이버시 기초를 정립한 SA3 Rel-18 보고서.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=33.898',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/33_series/33.898/',
    rawOutline: ['1-3 Scope', '4 Architectural overview', '5 Key issues', '6 Security solutions', '7 Conclusions'],
    rawExcerpt:
      '3GPP TR 33.898 (Rel-18): Foundational SA3 study on security and privacy threats and countermeasures for AI/ML-based services and applications in 5G.'
  }
];
