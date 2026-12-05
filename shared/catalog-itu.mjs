export const ituSpecs = [
  // =========================================================================
  // 5.1 ITU-R 6G · IMT-2030 핵심 (2개)
  // =========================================================================
  {
    id: 'itu-r-m2160',
    code: 'ITU-R M.2160-0',
    shortTitle: 'IMT-2030 (6G) 프레임워크 권고',
    officialTitle: 'Framework and overall objectives of the future development of IMT for 2030 and beyond',
    body: 'ITU-R',
    docType: 'Recommendation',
    category: 'itu-r',
    subCategory: '5.1 ITU-R 6G · IMT-2030 핵심',
    stratum: 'itu-r-vision',
    release: '2023-11 (IMT-2030)',
    workingGroup: 'ITU-R WP 5D',
    status: 'In Force',
    priority: 'P1',
    readingOrder: 1,
    summary:
      '6G(IMT-2030)의 공식 비전과 전체 목표를 확정한 최상위 ITU-R 권고(2023년 11월 승인). 6대 사용 시나리오(특히 Integrated AI and Communication)와 15개 역량 지표를 정의하며, 3GPP 6G 표준화의 최상위 나침반 역할을 한다.',
    whyItMatters:
      '읽기 순서 1순위. ITU-R에는 "AI-RAN"이라는 제목의 독립 표준이 없으며, M.2160이 AI와 통신의 결합을 6G의 핵심 축으로 선언하고 세부 구현은 3GPP TR 38.843/38.743/38.745 등으로 내려가는 계층 구조를 이해해야 한다.',
    keyPillars: [
      {
        title: 'Integrated AI and Communication',
        detail: 'IMT-2020에서 확장된 6대 대표 시나리오 중 하나로, 분산 AI/ML 모델 학습·추론과 네이티브 AI 무선 접속을 핵심 목표로 명시.'
      },
      {
        title: '6G Usage Scenarios (Hexagon / Wheel)',
        detail: 'Immersive Comm, Hyper-reliable Low-latency, Massive Comm + Integrated AI & Comm, Integrated Sensing & Comm(ISAC), Ubiquitous Connectivity.'
      },
      {
        title: '15 IMT-2030 Capabilities',
        detail: '기존 9개 성능 지표(Peak/User rate, Latency 등)에 AI-related capabilities, Sensing, Sustainability, Coverage, Interoperability 등 6개 신규 지표 추가.'
      },
      {
        title: 'Overarching Design Principles',
        detail: '지속가능성(Sustainability), 보안/프라이버시/복원력, 지능화(Native Intelligence), 연결의 포용성.'
      }
    ],
    clauses: [
      {
        section: '§1-3',
        title: 'Scope, Motivation & IMT-2030 Trends',
        summary: '2030년 이후 사회·기술 트렌드와 IMT-2020 대비 진화 방향 정의.'
      },
      {
        section: '§4',
        title: 'Usage Scenarios of IMT-2030',
        summary: '3대 5G 시나리오 확장 + 신규 3대 시나리오(Integrated AI and Communication, ISAC, Ubiquitous Connectivity).',
        highlight: '3GPP AI-RAN 및 29.832(6G AI 프로토콜)의 정당성을 부여하는 최상위 조항.'
      },
      {
        section: '§5',
        title: 'Capabilities of IMT-2030',
        summary: '15개 역량 지표 및 "AI-related capabilities" 정성·정량 목표 방향 제시.'
      },
      {
        section: '§6',
        title: 'Timeline & Relationship with Other Organizations',
        summary: '2024~2026 기술성능요구사항/평가기준 수립 → 2027~2029 후보 기술 평가 → 2030 승인 로드맵.'
      }
    ],
    keyTakeaways: [
      'ITU-R M.2160은 "무엇을(What)"과 "목표(Objectives)"를 정하고, "어떻게(How)" 프로토콜과 무선 인터페이스를 구현할지는 3GPP가 담당한다.',
      'IMT-2020 비전인 M.2083-0의 구조를 계승하면서 AI-Communication 통합과 ISAC을 정식 축으로 격상시켰다.'
    ],
    upstream: ['itu-r-m2083', 'itu-r-m2516'],
    downstream: ['tr-38-843', 'tr-38-743', 'tr-38-745', 'tr-29-832'],
    related: ['itu-t-y3172'],
    correlationNote: '모든 3GPP 6G 및 AI-RAN 연구의 최상위 목표·비전 근거 문서.',
    portalUrl: 'https://www.itu.int/rec/R-REC-M.2160/en',
    archiveUrl: 'https://www.itu.int/rec/R-REC-M.2160-0-202311-I/en',
    rawOutline: [
      '1 Introduction',
      '2 Scope and trends',
      '3 Potential user and application trends',
      '4 Usage scenarios of IMT-2030',
      '5 Capabilities of IMT-2030',
      '6 Future development framework and timeline'
    ],
    rawExcerpt:
      'Recommendation ITU-R M.2160-0 (Nov 2023): Defines the official framework and overall objectives for IMT-2030 (6G), establishing 6 usage scenarios including Integrated AI and Communication and 15 capability dimensions.'
  },
  {
    id: 'itu-r-m2516',
    code: 'ITU-R M.2516-0',
    shortTitle: '2030 이후 미래 IMT 기술동향 보고서',
    officialTitle: 'Future technology trends of terrestrial International Mobile Telecommunications systems towards 2030 and beyond',
    body: 'ITU-R',
    docType: 'Report',
    category: 'itu-r',
    subCategory: '5.1 ITU-R 6G · IMT-2030 핵심',
    stratum: 'itu-r-vision',
    release: '2022-11 (IMT-2030)',
    workingGroup: 'ITU-R WP 5D',
    status: 'In Force',
    priority: 'P1',
    readingOrder: 2,
    summary:
      'M.2160 권고에 앞서 2022년 11월 발행된 기술동향 보고서. AI/ML 네이티브 무선 인터페이스, 지능형 네트워크 자동화, 분산/엣지 컴퓨팅, RIS, THz 등 6G 후보 기술 풀을 총망라한다.',
    whyItMatters:
      '읽기 순서 2순위. AI/ML, 지능형 네트워크, 자동화, 분산·엣지 컴퓨팅이 6G 후보 기술 맥락에서 어떻게 분류되는지 가장 먼저 참고하는 ITU-R Report다.',
    keyPillars: [
      { title: 'AI-Native Air Interface & RAN', detail: 'E2E 학습 기반 송수신기, 시맨틱 통신, AI 기반 CSI/빔/자원 관리 기술 동향.' },
      { title: 'Distributed & Edge Computing Convergence', detail: '통신-컴퓨팅 융합(AI-RAN의 근간이 되는 엣지/분산 추론 구조).' },
      { title: 'Enabling Radio Technologies', detail: 'ISAC, RIS(Reconfigurable Intelligent Surfaces), Extreme MIMO, Sub-THz.' }
    ],
    clauses: [
      { section: '§4', title: 'Emerging Services & Technology Drivers', summary: 'AI 기반 서비스와 통신·센싱·컴퓨팅 융합 동인.' },
      { section: '§5', title: 'Technology Trends for Air Interface', summary: 'AI/ML 기반 PHY/MAC 최적화 및 신규 파형·안테나 기술.' },
      { section: '§6', title: 'Technology Trends for Radio Access Network', summary: 'RAN 자동화, 개방형/지능형 RAN 및 에너지 효율 기술.' }
    ],
    keyTakeaways: [
      'M.2160이 공식 비전(Framework)이라면, M.2516은 그 비전을 뒷받침하는 구체적 후보 기술 백서(Technology Trends)다.'
    ],
    upstream: [],
    downstream: ['itu-r-m2160', 'tr-38-843'],
    related: ['itu-t-y3172'],
    correlationNote: 'M.2160 수립의 기술적 근거가 된 ITU-R 6G 후보 기술 동향 보고서.',
    portalUrl: 'https://www.itu.int/pub/R-REP-M.2516',
    archiveUrl: 'https://www.itu.int/pub/R-REP-M.2516-2022',
    rawOutline: [
      '1-3 Scope & Motivations',
      '4 Technology drivers',
      '5 Air interface technology trends (incl. AI/ML)',
      '6 Network and RAN architecture trends',
      '7 Spectrum and sustainability considerations'
    ],
    rawExcerpt:
      'Report ITU-R M.2516-0 (Nov 2022): Comprehensive survey of future technology trends towards 2030 and beyond, highlighting AI-native air interfaces, intelligent network automation, and distributed computing.'
  },

  // =========================================================================
  // 5.2 IMT-2020에서 이어지는 전 단계 문서 (5개)
  // =========================================================================
  {
    id: 'itu-r-m2083',
    code: 'ITU-R M.2083-0',
    shortTitle: 'IMT-2020 (5G) 비전 권고',
    officialTitle: 'IMT Vision – Framework and overall objectives of the future development of IMT for 2020 and beyond',
    body: 'ITU-R',
    docType: 'Recommendation',
    category: 'itu-r',
    subCategory: '5.2 IMT-2020 전 단계 문서',
    stratum: 'itu-r-vision',
    release: '2015-09 (IMT-2020)',
    workingGroup: 'ITU-R WP 5D',
    status: 'In Force',
    priority: 'P2',
    summary:
      '5G(IMT-2020)의 3대 사용 시나리오(eMBB, URLLC, mMTC)와 8대 역량 지표를 정립한 역사적 비전 문서. 6G 비전(M.2160)이 이 구조에서 직계 진화했다.',
    whyItMatters:
      'M.2160의 6대 시나리오 및 15개 지표가 M.2083의 3대 시나리오·8개 지표에서 어떻게 확장되었는지 비교·대조할 때 반드시 본다.',
    keyPillars: [
      { title: 'eMBB / URLLC / mMTC Triangle', detail: '6G M.2160에서 확장·계승된 3대 기본 축.' },
      { title: '8 IMT-2020 Capabilities', detail: '20Gbps Peak, 100Mbps User-experienced, 1ms Latency 등 5G 기준선.' }
    ],
    clauses: [
      { section: '§4', title: 'Usage Scenarios (eMBB, URLLC, mMTC)', summary: '5G 서비스 트라이앵글 정의.' },
      { section: '§5', title: 'Capabilities of IMT-2020', summary: '8대 핵심 성능 목표 스파이더 차트.' }
    ],
    keyTakeaways: [
      'M.2083 → M.2410 → M.2411 → M.2412 → M.2150으로 이어진 IMT-2020 표준화 파이프라인이 그대로 IMT-2030(6G)에서도 반복된다.'
    ],
    upstream: [],
    downstream: ['itu-r-m2160', 'itu-r-m2410', 'itu-r-m2411', 'itu-r-m2412', 'itu-r-m2150'],
    related: [],
    correlationNote: 'IMT-2020(5G) 비전의 원형이자 M.2160(6G)의 직계 선행 권고.',
    portalUrl: 'https://www.itu.int/rec/R-REC-M.2083/en',
    archiveUrl: 'https://www.itu.int/rec/R-REC-M.2083-0-201509-I/en',
    rawOutline: ['1-3 Scope', '4 Usage scenarios', '5 Capabilities of IMT-2020', '6 Relationship with existing IMT'],
    rawExcerpt:
      'Recommendation ITU-R M.2083-0 (Sep 2015): Defines the IMT-2020 (5G) vision—eMBB, URLLC, and mMTC—which serves as the structural template for IMT-2030 (M.2160).'
  },
  {
    id: 'itu-r-m2410',
    code: 'ITU-R M.2410-0',
    shortTitle: 'IMT-2020 최소 성능 요구사항',
    officialTitle: 'Minimum requirements related to technical performance for IMT-2020 radio interface(s)',
    body: 'ITU-R',
    docType: 'Report',
    category: 'itu-r',
    subCategory: '5.2 IMT-2020 전 단계 문서',
    stratum: 'itu-r-vision',
    release: '2017-11 (IMT-2020)',
    workingGroup: 'ITU-R WP 5D',
    status: 'In Force',
    priority: 'P3',
    summary:
      'M.2083의 비전을 정량적 수치(Peak spectral efficiency, User plane latency, Mobility, Connection density 등)로 구체화한 IMT-2020 최소 기술 성능 요구사항 보고서.',
    whyItMatters:
      '6G M.2160 이후 2026~2027년 IMT-2030 최소 기술 성능 요구사항 문서가 어떻게 작성될지 정확히 예측할 수 있는 기준 템플릿이다.',
    keyPillars: [
      { title: 'Quantitative Radio KPIs', detail: '주파수 효율, 지연, 이동성(500km/h), 연결 밀도(10^6/km²), 에너지 효율 기준.' }
    ],
    clauses: [
      { section: '§4', title: 'Technical Performance Requirements', summary: '13개 정량 평가 항목별 최소 합격 기준 정의.' }
    ],
    keyTakeaways: [
      '비전(M.2083) 다음 단계인 "최소 성능 요구사항(M.2410)"의 구조를 보여주며, AI-RAN 6G 성능 평가 기준 설계에 참고된다.'
    ],
    upstream: ['itu-r-m2083'],
    downstream: ['itu-r-m2411', 'itu-r-m2412'],
    related: ['itu-r-m2160'],
    correlationNote: 'IMT-2020 후보 무선 기술의 최소 합격선을 규정한 기술 요구사항 보고서.',
    portalUrl: 'https://www.itu.int/pub/R-REP-M.2410',
    archiveUrl: 'https://www.itu.int/pub/R-REP-M.2410-2017',
    rawOutline: ['1-3 Scope', '4 Technical performance requirements for IMT-2020'],
    rawExcerpt:
      'Report ITU-R M.2410-0 (Nov 2017): Establishes minimum quantitative technical performance requirements for IMT-2020 candidate radio interface technologies.'
  },
  {
    id: 'itu-r-m2411',
    code: 'ITU-R M.2411-0',
    shortTitle: 'IMT-2020 제출 요구사항·평가기준',
    officialTitle: 'Requirements, evaluation criteria and submission templates for the development of IMT-2020',
    body: 'ITU-R',
    docType: 'Report',
    category: 'itu-r',
    subCategory: '5.2 IMT-2020 전 단계 문서',
    stratum: 'itu-r-vision',
    release: '2017-11 (IMT-2020)',
    workingGroup: 'ITU-R WP 5D',
    status: 'In Force',
    priority: 'P3',
    summary:
      '3GPP 등 외부 표준화 기구(Proponent)가 IMT-2020 후보 무선 인터페이스 기술(RIT/SRIT)을 제출할 때 따라야 하는 서비스/스펙트럼/기술 요구사항과 제출 템플릿을 정의한 문서.',
    whyItMatters:
      '6G 후보 기술(예: 3GPP 6G RAN)이 ITU-R에 제출될 때 거치는 공식 평가·제출 프로세스의 구조를 보여준다.',
    keyPillars: [
      { title: 'RIT / SRIT Submission Templates', detail: '후보 기술 특성 서술 양식 및 준수 체크리스트.' },
      { title: 'Evaluation Criteria', detail: 'M.2410 요구사항을 충족하는지 판정하는 공식 평가 기준.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Evaluation Criteria & Submission Process', summary: 'RIT/SRIT 제출 양식과 독립 평가 그룹(IEG) 심사 절차.' }
    ],
    keyTakeaways: [
      'M.2410(요구사항) - M.2411(제출/평가기준) - M.2412(평가방법론) 세트가 3GPP 기술을 공식 IMT 표준으로 승인받는 관문이다.'
    ],
    upstream: ['itu-r-m2083', 'itu-r-m2410'],
    downstream: ['itu-r-m2150'],
    related: ['itu-r-m2412'],
    correlationNote: 'IMT 후보 기술 제출 및 평가 기준을 정의한 절차 문서.',
    portalUrl: 'https://www.itu.int/pub/R-REP-M.2411',
    archiveUrl: 'https://www.itu.int/pub/R-REP-M.2411-2017',
    rawOutline: ['1-3 Scope', '4 Requirements & evaluation criteria', '5 Submission templates'],
    rawExcerpt:
      'Report ITU-R M.2411-0 (Nov 2017): Defines submission templates, service/spectrum requirements, and evaluation criteria for IMT-2020 RIT/SRIT proposals.'
  },
  {
    id: 'itu-r-m2412',
    code: 'ITU-R M.2412-0',
    shortTitle: 'IMT-2020 평가 가이드라인',
    officialTitle: 'Guidelines for evaluation of radio interface technologies for IMT-2020',
    body: 'ITU-R',
    docType: 'Report',
    category: 'itu-r',
    subCategory: '5.2 IMT-2020 전 단계 문서',
    stratum: 'itu-r-vision',
    release: '2017-10 (IMT-2020)',
    workingGroup: 'ITU-R WP 5D',
    status: 'In Force',
    priority: 'P3',
    summary:
      'M.2410 요구사항을 시뮬레이션·해석·인스펙션으로 검증하기 위한 채널 모델, 테스트 환경(Indoor Hotspot, Dense Urban, Rural, Urban Macro), 트래픽 모델 및 시뮬레이션 가이드라인.',
    whyItMatters:
      '3GPP RAN1의 AI/ML 시뮬레이션 평가(TR 38.843 등)에서도 채널·배치 환경 모델링 시 ITU-R M.2412 방법론과의 정합성이 중요하다.',
    keyPillars: [
      { title: 'Test Environments & Channel Models', detail: 'eMBB/URLLC/mMTC 테스트 환경별 채널 파라미터와 안테나 구성.' },
      { title: 'Simulation vs Analytical vs Inspection', detail: 'KPI 항목별 검증 방법론 구분.' }
    ],
    clauses: [
      { section: '§4-7', title: 'Evaluation Configurations & Channel Models', summary: '시스템 레벨/링크 레벨 시뮬레이션 파라미터.' }
    ],
    keyTakeaways: [
      '6G IMT-2030 평가 가이드라인 역시 M.2412의 체계를 기반으로 AI/ISAC 테스트 시나리오가 추가되는 형태로 제정될 예정이다.'
    ],
    upstream: ['itu-r-m2083', 'itu-r-m2410'],
    downstream: ['itu-r-m2150'],
    related: ['itu-r-m2411', 'tr-38-843'],
    correlationNote: 'IMT 무선 인터페이스 성능 평가 시뮬레이션 및 채널 모델 표준 가이드라인.',
    portalUrl: 'https://www.itu.int/pub/R-REP-M.2412',
    archiveUrl: 'https://www.itu.int/pub/R-REP-M.2412-2017',
    rawOutline: ['1-3 Scope', '4 Test environments', '5 Evaluation methodologies', '6 Channel models'],
    rawExcerpt:
      'Report ITU-R M.2412-0 (Oct 2017): Detailed evaluation guidelines, test environments, and channel models for assessing IMT-2020 candidate radio interfaces.'
  },
  {
    id: 'itu-r-m2150',
    code: 'ITU-R M.2150',
    shortTitle: 'IMT-2020 지상 무선 인터페이스 상세 규격',
    officialTitle: 'Detailed specifications of the terrestrial radio interfaces of International Mobile Telecommunications-2020 (IMT-2020)',
    body: 'ITU-R',
    docType: 'Recommendation',
    category: 'itu-r',
    subCategory: '5.2 IMT-2020 전 단계 문서',
    stratum: 'itu-r-vision',
    release: 'IMT-2020 (Rel-15~18 Revisions)',
    workingGroup: 'ITU-R WP 5D',
    status: 'In Force',
    priority: 'P3',
    summary:
      '평가·승인을 통과한 5G 지상 무선 인터페이스 상세 규격(3GPP 5G-SRIT / 5G-RIT 등)을 수록하고, 후속 리비전(-1, -2 등)을 통해 Rel-16/17/18 규격을 포괄하는 최종 권고.',
    whyItMatters:
      'ITU-R 표준화 파이프라인의 최종 산출물 형태를 보여주며, 3GPP TS 38 시리즈가 어떻게 ITU-R 공식 표준으로 등재되는지 확인할 수 있다.',
    keyPillars: [
      { title: 'Approved IMT-2020 RIT/SRIT', detail: '3GPP NR+LTE(5G-SRIT) 및 3GPP NR(5G-RIT) 등 공식 승인 규격 참조.' }
    ],
    clauses: [
      { section: '§4', title: 'Specifications of IMT-2020 Radio Interfaces', summary: '3GPP 등 외부 SDO 규격으로의 트랜스포지션 링크.' }
    ],
    keyTakeaways: [
      '6G 역시 2030년경 IMT-2030 M.2150 후속 권고에 3GPP 6G NR/AI-RAN 규격이 최종 등재되는 수순을 밟는다.'
    ],
    upstream: ['itu-r-m2083', 'itu-r-m2411', 'itu-r-m2412'],
    downstream: [],
    related: ['tr-38-843'],
    correlationNote: 'IMT-2020 무선 인터페이스 표준화 파이프라인의 최종 권고 문서.',
    portalUrl: 'https://www.itu.int/rec/R-REC-M.2150/en',
    archiveUrl: 'https://www.itu.int/rec/R-REC-M.2150/en',
    rawOutline: ['1-3 Scope', '4 Detailed specifications of IMT-2020 terrestrial radio interfaces'],
    rawExcerpt:
      'Recommendation ITU-R M.2150: Detailed specifications of approved terrestrial radio interfaces for IMT-2020, transposing 3GPP 5G NR specifications into ITU-R standards.'
  },

  // =========================================================================
  // 6. 자주 헷갈리는 ITU-T 참조 문서 (2개)
  // =========================================================================
  {
    id: 'itu-t-y3172',
    code: 'ITU-T Y.3172',
    shortTitle: '미래 네트워크 ML 아키텍처 프레임워크',
    officialTitle: 'Architectural framework for machine learning in future networks including IMT-2020',
    body: 'ITU-T',
    docType: 'Recommendation',
    category: 'itu-t',
    subCategory: 'ITU-T AI/ML 네트워크 아키텍처',
    stratum: 'itu-t-ml',
    release: '2019-06 (SG13)',
    workingGroup: 'ITU-T SG13',
    status: 'In Force',
    priority: 'P1',
    readingOrder: 7,
    summary:
      '미래 네트워크(IMT-2020 포함)에 머신러닝을 구조적으로 통합하기 위한 ITU-T SG13의 대표 아키텍처 권고. ML Pipeline(SRC/C/P/A/D), MLFO(Orchestrator), ML Sandbox 개념을 정의했다.',
    whyItMatters:
      '읽기 순서 7순위이자 핵심 구분 포인트! AI-RAN 논문·보고서에서 자주 인용되지만 ITU-R이 아니라 **ITU-T** 문서다. 3GPP NWDAF/OAM(TS 28.105)과 유사하게 ML Pipeline + MLFO + Sandbox 추상 계층을 제공해 네트워크 ML 아키텍처 관점을 보완한다.',
    keyPillars: [
      {
        title: 'ML Pipeline (SRC / C / P / A / D)',
        detail: 'Data Source(SRC), Collector(C), Preprocessor(P), Model/Analytics(A), Distributor(D)로 구성된 표준 데이터/추론 파이프라인.'
      },
      {
        title: 'MLFO (ML Function Orchestrator)',
        detail: '다중 ML 파이프라인의 생성·모니터링·체이닝 및 Closed-loop 제어를 담당하는 오케스트레이션 계층.'
      },
      {
        title: 'ML Sandbox',
        detail: '실제 상용망(Underlay Network)에 배포하기 전에 ML 모델을 격리·훈련·검증하는 샌드박스 환경.'
      }
    ],
    clauses: [
      { section: '§6', title: 'High-Level Architectural Framework', summary: 'Management subsystem(MLFO)과 ML Pipeline(Underlay 연동) 구조.' },
      { section: '§7', title: 'ML Pipeline & ML Sandbox', summary: '데이터 수집-전처리-학습-배포 노드 분리 및 샌드박스 검증 절차.', highlight: '3GPP의 Pre-deployment testing(TS 28.105) 및 NWDAF MTLF/AnLF 개념과 비교 학습 시 인사이트가 크다.' },
      { section: '§8', title: 'Integration with IMT-2020 Networks', summary: '고수준 ML 오버레이가 언더레이 통신망(5G/6G)에 붙는 결합 패턴.' }
    ],
    keyTakeaways: [
      '절대 ITU-R 문서로 혼동하지 말 것: Y-시리즈는 ITU-T SG13 표준이다.',
      'MLFO와 ML Sandbox 개념은 3GPP AI-RAN/OAM 아키텍처를 추상 계층에서 보완 설명할 때 표준 레퍼런스로 폭넓게 인용된다.'
    ],
    upstream: ['itu-t-y3061'],
    downstream: [],
    related: ['itu-r-m2160', 'itu-r-m2516', 'tr-38-745', 'ts-28-105', 'ts-23-288'],
    correlationNote: 'ITU-R(비전) 및 3GPP(무선/코어 구현)와 달리 네트워크 내 ML 파이프라인·오케스트레이션(MLFO) 추상 아키텍처를 제공하는 ITU-T 권고.',
    portalUrl: 'https://www.itu.int/rec/T-REC-Y.3172/en',
    archiveUrl: 'https://www.itu.int/rec/T-REC-Y.3172-201906-I/en',
    rawOutline: [
      '1-5 Scope, References, Definitions, Abbreviations',
      '6 Architectural requirements for ML in future networks',
      '7 Architectural framework (ML Pipeline, MLFO, ML Sandbox)',
      '8 Integration into IMT-2020 and future networks',
      'Appendix Use cases'
    ],
    rawExcerpt:
      'Recommendation ITU-T Y.3172 (Jun 2019): Defines the architectural framework for machine learning in future networks including IMT-2020, introducing ML Pipelines, ML Function Orchestrator (MLFO), and ML Sandbox.'
  },
  {
    id: 'itu-t-y3061',
    code: 'ITU-T Y.3061',
    shortTitle: '미래 네트워크/자율 네트워크 아키텍처',
    officialTitle: 'Autonomous networks – Architecture framework (Future networks / IMT-2020 architecture & functional requirements context)',
    body: 'ITU-T',
    docType: 'Recommendation',
    category: 'itu-t',
    subCategory: 'ITU-T AI/ML 네트워크 아키텍처',
    stratum: 'itu-t-ml',
    release: '2022-05 (SG13)',
    workingGroup: 'ITU-T SG13',
    status: 'In Force',
    priority: 'P2',
    summary:
      'ITU-T SG13의 미래 네트워크 및 자율 네트워크(Autonomous Networks) 아키텍처 프레임워크 권고. 개방형 제어 루프(Exploratory Evolution, Real-time Responsive Experimentation)와 지식 기반 자율 동작 요구사항을 정의한다.',
    whyItMatters:
      'Y.3172와 함께 AI-RAN 조사에서 빈번히 인용되는 ITU-T 핵심 문서로, 지능형 자율 제어 루프와 미래 네트워크 기능 요구사항의 배경을 제공한다.',
    keyPillars: [
      { title: 'Autonomous Network Loops', detail: '진화형(Exploratory Evolution) 및 실시간 실험(Real-time Experimentation) 폐쇄 루프.' },
      { title: 'Knowledge Base & Awareness', detail: '지식 베이스와 동적 콘텍스트 인식을 통한 무인/자율 망 제어.' }
    ],
    clauses: [
      { section: '§6-7', title: 'Functional Architecture & Requirements', summary: '자율 네트워크 구성요소, 지식 관리 및 동적 제어 루프.' }
    ],
    keyTakeaways: [
      'ITU-R 문서가 아닌 ITU-T SG13 권고임을 명확히 구분해야 하며, 공식 ITU-T 타이틀(Autonomous networks – Architecture framework)과 함께 미래 네트워크 기능 요구사항 맥락에서 참조한다.'
    ],
    upstream: [],
    downstream: ['itu-t-y3172'],
    related: ['tr-28-882', 'itu-r-m2160'],
    correlationNote: 'Y.3172(ML 아키텍처)와 함께 미래·자율 네트워크의 제어 루프 및 기능 요구사항을 보완하는 ITU-T 권고.',
    portalUrl: 'https://www.itu.int/rec/T-REC-Y.3061/en',
    archiveUrl: 'https://www.itu.int/rec/T-REC-Y.3061-202205-I/en',
    rawOutline: [
      '1-5 Scope, References, Definitions',
      '6 Requirements for autonomous/future networks',
      '7 Architecture framework and control loops',
      '8 Security considerations'
    ],
    rawExcerpt:
      'Recommendation ITU-T Y.3061: ITU-T SG13 architecture framework covering autonomous control loops, knowledge representation, and functional requirements for future networks including IMT-2020.'
  }
];
