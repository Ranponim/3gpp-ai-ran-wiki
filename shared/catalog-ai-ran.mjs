export const aiRanAndTsAndNwdafSpecs = [
  // =========================================================================
  // 1. 3GPP AI-RAN 직접 관련 TR (5개)
  // =========================================================================
  {
    id: 'tr-38-843',
    code: 'TR 38.843',
    shortTitle: 'AI/ML for NR air interface',
    officialTitle: 'Study on Artificial Intelligence (AI)/Machine Learning (ML) for NR air interface',
    body: '3GPP',
    docType: 'TR',
    category: 'ai-ran-tr',
    subCategory: '3GPP AI-RAN 직접 관련 TR',
    stratum: '3gpp-ai-ran',
    release: 'Rel-18 → Rel-19',
    workingGroup: 'RAN1 / RAN2 / RAN3',
    status: 'Published',
    priority: 'P1',
    readingOrder: 3,
    summary:
      '3GPP가 NR 무선 인터페이스(PHY/MAC/RRM)에 AI/ML 프레임워크를 공식 도입한 출발점 문서. CSI 피드백 압축·예측, 빔 관리, 측위 정확도 향상 3대 유스케이스와 공통 Life Cycle Management(LCM) 구조를 정립했다.',
    whyItMatters:
      'AI-RAN 연구의 최우선 기준 문서(1순위). Rel-19/Rel-20 규범화(TS 38.331, 38.214 등)로 내려가는 모든 무선 계층 AI/ML 용어와 LCM 개념(Functionality-based vs Model-ID-based)이 여기서 정의된다.',
    keyPillars: [
      {
        title: 'CSI Feedback Enhancement',
        detail: 'Two-sided Autoencoder 기반 CSI 압축(UE 인코더 + gNB 디코더)과 시/공간·주파수 도메인 CSI 예측으로 UL 피드백 오버헤드 절감.'
      },
      {
        title: 'Beam Management',
        detail: '희소 L1-RSRP 측정만으로 공간·시간 도메인 최적 Rx/Tx 빔을 예측하여 빔 스위핑 지연과 UE 전력 소모를 단축.'
      },
      {
        title: 'Positioning Accuracy',
        detail: 'CIR/PDP 기반 Direct AI/ML 측위 및 NLOS/LOS 판별을 통해 다중경로 열악 환경의 측위 오차 저감.'
      },
      {
        title: 'Life Cycle Management (LCM)',
        detail: '데이터 수집, 모델 학습/전달, 추론, 성능 모니터링, 모델 활성화/비활성화 및 레거시 폴백(Fallback) 제어 프레임워크.'
      }
    ],
    clauses: [
      {
        section: '§4',
        title: 'General AI/ML Framework & Terminology',
        summary: 'UE-sided, gNB-sided, Two-sided 모델 배치 유형 및 Functionality-based vs Model-ID-based 식별 체계 정의.',
        highlight: 'Two-sided 모델 상호운용성을 위해 Joint Training 또는 Latent-space 정렬이 필요하며 이 논의가 Rel-19 TR 38.743으로 계승됨.'
      },
      {
        section: '§5',
        title: 'AI/ML for CSI Feedback & Prediction',
        summary: 'Spatial-frequency CSI 압축과 Temporal CSI 예측 구조, 참조 신호/피드백 오버헤드 및 일반화(Generalization) 평가.'
      },
      {
        section: '§6',
        title: 'AI/ML for Beam Management',
        summary: 'BM-Case1(Spatial beam prediction)과 BM-Case2(Temporal beam prediction)의 Set A/Set B 빔 구성 및 Top-K 정확도 KPI.'
      },
      {
        section: '§7',
        title: 'AI/ML for Positioning Accuracy',
        summary: 'Direct AI/ML positioning 및 AI/ML-assisted positioning(NLOS 식별, ToA/AoA 추정) 케이스와 PRU/데이터셋 요구사항.'
      },
      {
        section: '§8',
        title: 'Life Cycle Management & Standardization Impact',
        summary: '성능 모니터링 지표, 모델 스위칭/폴백 조건, RRC/MAC-CE/L1 시그널링 및 RAN2/RAN3 인터페이스 영향 분석.'
      }
    ],
    keyTakeaways: [
      'Two-sided CSI 모델에서 벤더 간 상호운용성 확보가 핵심 병목이며, Rel-19에서 Reference Model / Joint Training 규격화로 이어진다.',
      'Functionality-based LCM(모델 ID 비공개, 기능 단위 관리)과 Model-ID-based LCM의 시그널링 차이를 구분해야 한다.',
      '성능 저하 시 즉각적인 레거시 NR 절차로의 Fallback 메커니즘이 필수 요구사항이다.'
    ],
    upstream: ['itu-r-m2160', 'itu-r-m2516'],
    downstream: ['tr-38-743', 'tr-38-744', 'tr-38-745', 'tr-33-877'],
    related: ['tr-22-850', 'ts-28-105'],
    correlationNote: 'ITU-R M.2160/M.2516의 AI-native air interface 비전을 실제 NR PHY/MAC 절차로 최초 구체화한 허브 문서.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=38.843',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/38_series/38.843/',
    rawOutline: [
      '1 Scope',
      '2 References',
      '3 Definitions, symbols and abbreviations',
      '4 General framework for AI/ML in NR air interface',
      '5 AI/ML for CSI feedback enhancement',
      '6 AI/ML for beam management',
      '7 AI/ML for positioning accuracy enhancements',
      '8 Life cycle management (LCM) and specification impacts',
      '9 Conclusions'
    ],
    rawExcerpt:
      '3GPP TR 38.843 (Rel-18/19): Studies AI/ML techniques for NR air interface focusing on CSI feedback enhancement, beam management, and positioning accuracy, establishing common LCM concepts (data collection, model training, inference, monitoring, and fallback) and RAN1/RAN2/RAN3 signaling impacts.'
  },
  {
    id: 'tr-38-743',
    code: 'TR 38.743',
    shortTitle: 'AI/ML for NG-RAN',
    officialTitle: 'Study on enhancements for Artificial Intelligence (AI)/Machine Learning (ML) for NG-RAN',
    body: '3GPP',
    docType: 'TR',
    category: 'ai-ran-tr',
    subCategory: '3GPP AI-RAN 직접 관련 TR',
    stratum: '3gpp-ai-ran',
    release: 'Rel-19',
    workingGroup: 'RAN3',
    status: 'Active',
    priority: 'P1',
    readingOrder: 4,
    summary:
      'Rel-18 NG-RAN AI/ML(에너지 절감, 부하 분산, 이동성 최적화 기초)을 확장하여 네트워크 측 AI/ML 기능 고도화, F1/Xn/E1 인터페이스 시그널링, OAM 연계 데이터 수집 및 모델 전송 절차를 다루는 Rel-19 RAN3 연구 문서.',
    whyItMatters:
      '물리계층 중심인 38.843과 달리 기지국/CU-DU/인접 gNB 간 NG-RAN 아키텍처와 인터페이스(Xn, F1, E1)를 다루므로 실제 AI-RAN 노드 간 협업 설계에 직결된다.',
    keyPillars: [
      {
        title: 'NG-RAN Node-level Coordination',
        detail: 'gNB-CU/DU 분리 구조와 다중 기지국 간 Xn/F1 인터페이스를 통한 AI/ML 추론 결과 및 피드백 교환.'
      },
      {
        title: 'Data Collection & Training Support',
        detail: 'RAN3 기반 측정 데이터 수집, 라벨링 피드백, 그리고 OAM(SA5 TS 28.105)과의 모델 생명주기 연동.'
      },
      {
        title: 'Energy Saving & Load Balancing',
        detail: '트래픽 예측 기반 셀 슬립/웨이크업 및 다중 반송파·이종망 부하 분산 고도화.'
      },
      {
        title: 'Cross-Vendor Interoperability',
        detail: '멀티 벤더 환경에서의 표준화된 입력/출력 IE 정의 및 추론 신뢰도 지표 전달.'
      }
    ],
    clauses: [
      {
        section: '§4',
        title: 'NG-RAN AI/ML Architecture & Roles',
        summary: 'Model Training Function과 Inference Function의 NG-RAN 내 논리적 배치 옵션 분석.'
      },
      {
        section: '§5',
        title: 'Enhancements for Network Energy Saving & Load Balancing',
        summary: '예측 기반 자원 스케줄링 및 인접 셀 협업 에너지 절감 시그널링(XnAP).'
      },
      {
        section: '§6',
        title: 'Data Collection, Feedback & Performance Monitoring',
        summary: '추론 정확도 저하 감지 및 재학습 트리거를 위한 RAN3 피드백 루프.'
      }
    ],
    keyTakeaways: [
      '38.843이 UE-gNB 에어 인터페이스 중심이라면 38.743은 gNB 내부(CU-DU) 및 gNB 간(Xn) 네트워크 AI 협업을 다룬다.',
      'O-RAN RIC / SA5(TS 28.105)와의 관리 경계면 정합성을 볼 때 반드시 함께 대조해야 한다.'
    ],
    upstream: ['tr-38-843', 'itu-r-m2160'],
    downstream: ['tr-38-744', 'tr-38-745'],
    related: ['ts-28-105', 'ts-23-288', 'tr-33-877'],
    correlationNote: 'TR 38.843의 에어 인터페이스 LCM을 NG-RAN 노드 및 Xn/F1 인터페이스 차원으로 확장.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=38.743',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/38_series/38.743/',
    rawOutline: [
      '1 Scope',
      '2 References',
      '3 Definitions and abbreviations',
      '4 General principles for NG-RAN AI/ML enhancements',
      '5 Use case enhancements (Energy saving, Load balancing, Mobility)',
      '6 Signaling and interface impacts (Xn, F1, E1)',
      '7 Conclusions'
    ],
    rawExcerpt:
      '3GPP TR 38.743 (Rel-19): Investigates enhancements for AI/ML in NG-RAN including cross-node coordination over Xn/F1 interfaces, enhanced data collection/feedback mechanisms, and energy saving / load balancing optimization.'
  },
  {
    id: 'tr-38-744',
    code: 'TR 38.744',
    shortTitle: 'AI/ML for mobility in NR',
    officialTitle: 'Study on Artificial Intelligence (AI)/Machine Learning (ML) for mobility in NR',
    body: '3GPP',
    docType: 'TR',
    category: 'ai-ran-tr',
    subCategory: '3GPP AI-RAN 직접 관련 TR',
    stratum: '3gpp-ai-ran',
    release: 'Rel-19',
    workingGroup: 'RAN2 / RAN3',
    status: 'Active',
    priority: 'P1',
    readingOrder: 5,
    summary:
      'NR 이동성(Mobility) 절차에 AI/ML을 적용하여 RRM 측정 오버헤드 감소, 핸드오버 실패(HOF)/핑퐁 최소화, L1/L2 Triggered Mobility(LTM) 및 궤적 예측 기반 선제적 타겟 셀 선택을 연구하는 Rel-19 문서.',
    whyItMatters:
      '고주파/고밀도 6G 셀 환경에서 핸드오버 지연과 RLF(Radio Link Failure)를 줄이는 핵심 연구로, UE-측 예측과 네트워크-측 예측의 역할 분담을 명확히 보여준다.',
    keyPillars: [
      {
        title: 'Measurement Prediction & Reduction',
        detail: '모든 인접 셀 측정 대신 과거 이력·서빙 셀 신호로 타겟 셀 품질(RSRP/RSRQ)을 예측해 측정 갭과 UE 전력 절감.'
      },
      {
        title: 'AI/ML-assisted LTM & CHO',
        detail: 'L1/L2 Triggered Mobility 및 Conditional Handover 후보 셀 랭킹과 실행 시점 예측.'
      },
      {
        title: 'HOF / Ping-Pong Mitigation',
        detail: 'UE 이동 궤적과 채널 변화를 학습해 조기/지연 핸드오버 및 불필요한 핑퐁 최소화.'
      },
      {
        title: 'LCM for Mobility Models',
        detail: '고속 이동/도심/실내 등 환경 변화에 따른 모델 일반화 검증 및 레거시 측정 기반 폴백.'
      }
    ],
    clauses: [
      {
        section: '§4',
        title: 'Mobility Use Cases & Deployment Scenarios',
        summary: 'UE-sided vs Network-sided 이동성 예측 시나리오 및 L3/LTM 적용 범위 분류.'
      },
      {
        section: '§5',
        title: 'RRM Measurement & Event Prediction',
        summary: '시간/주파수 예측 윈도우, 입력 특징량(L1/L3 RSRP, UE 속도/궤적) 및 KPI 정의.'
      },
      {
        section: '§6',
        title: 'Standardization & RRC/Xn Signaling Impacts',
        summary: '예측 결과 보고 방식, 모델 배포·모니터링 및 레거시 이벤트 기반 HO 폴백 절차.'
      }
    ],
    keyTakeaways: [
      'Rel-19에서 이동성 측정 감소와 핸드오버 성공률 개선을 정량적으로 평가한 핵심 문서.',
      'Rel-20 TR 38.745의 멀티홉 궤적 예측 및 inter-CU LTM으로 자연스럽게 연결된다.'
    ],
    upstream: ['tr-38-843', 'tr-38-743'],
    downstream: ['tr-38-745'],
    related: ['tr-33-877', 'ts-23-288'],
    correlationNote: 'TR 38.843의 에어 인터페이스 AI 프레임워크를 NR Mobility/LTM 도메인으로 특화 적용.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=38.744',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/38_series/38.744/',
    rawOutline: [
      '1 Scope',
      '2 References',
      '3 Definitions and abbreviations',
      '4 AI/ML for NR mobility framework',
      '5 UE-sided and network-sided mobility prediction',
      '6 Performance evaluation and KPIs',
      '7 LCM and signaling impacts',
      '8 Conclusions'
    ],
    rawExcerpt:
      '3GPP TR 38.744 (Rel-19): Evaluates AI/ML models for NR mobility management including RRM measurement prediction, target cell ranking, handover failure/ping-pong reduction, and LTM integration.'
  },
  {
    id: 'tr-38-745',
    code: 'TR 38.745',
    shortTitle: 'AI/ML for NG-RAN Phase 3',
    officialTitle: 'Study on Artificial Intelligence (AI)/Machine Learning (ML) for NG-RAN Phase 3',
    body: '3GPP',
    docType: 'TR',
    category: 'ai-ran-tr',
    subCategory: '3GPP AI-RAN 직접 관련 TR',
    stratum: '3gpp-ai-ran',
    release: 'Rel-20',
    workingGroup: 'RAN3 / RAN2',
    status: 'Active',
    priority: 'P1',
    readingOrder: 6,
    summary:
      'Rel-20으로 진입하는 NG-RAN AI/ML 3단계 연구. 다중 홉 UE 궤적 예측, AI/ML 기반 L1/L2 Triggered Mobility(LTM) 고도화, Intra-CU 및 Inter-CU 이동성 협업, 그리고 6G AI-native RAN으로의 교량 역할을 수행한다.',
    whyItMatters:
      '현재 진행 중인 Rel-20 최신 AI-RAN 표준화 동향을 파악하는 핵심 문서로, 6G AI-RAN 구조의 직접적 전신이다.',
    keyPillars: [
      {
        title: 'Multi-hop Trajectory & LTM',
        detail: '단일 셀 전이를 넘어 다중 홉 이동 경로를 예측하고 Inter-CU LTM 후보 셀을 사전 준비.'
      },
      {
        title: 'Intra-CU & Inter-CU Collaboration',
        detail: 'CU 간 Xn 인터페이스를 통한 AI 추론 컨텍스트 및 모델 상태 공유.'
      },
      {
        title: '6G-Bridge Native RAN Intelligence',
        detail: '분산 추론, 분산 학습, 에너지 효율과 SLA 보장을 통합하는 차세대 NG-RAN 지능화.'
      }
    ],
    clauses: [
      {
        section: '§4',
        title: 'Phase 3 Scope & Rel-20 Architecture Extensions',
        summary: 'Rel-18/19 대비 확장된 유스케이스(Inter-CU LTM, 다중 홉 예측, 자원 협업) 정의.'
      },
      {
        section: '§5',
        title: 'AI/ML-assisted LTM & Candidate Cell Preparation',
        summary: 'L1/L2 트리거 기반 고속 이동성에서 AI 기반 후보 셀 선별 및 자원 예약 최적화.'
      },
      {
        section: '§6',
        title: 'Cross-Node Model Monitoring & Data Exchange',
        summary: '다중 노드 추론 일관성 검증 및 6G RAN 진화를 위한 인터페이스 요구사항.'
      }
    ],
    keyTakeaways: [
      'Rel-20은 5G-Advanced의 마지막이자 6G Study Item과 맞물리는 릴리즈로, 38.745의 합의 사항이 6G RAN AI 아키텍처의 출발선이 된다.',
      'Inter-CU LTM과 Multi-hop 예측은 기존 Rel-19 38.743/38.744 대비 가장 큰 구조적 진전이다.'
    ],
    upstream: ['tr-38-743', 'tr-38-744', 'itu-r-m2160'],
    downstream: ['tr-29-832'],
    related: ['tr-28-882', 'tr-33-877', 'itu-t-y3172'],
    correlationNote: 'Rel-19 TR 38.743/38.744를 통합 고도화하여 Rel-20/6G AI-RAN으로 연결하는 Phase 3 연구.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=38.745',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/38_series/38.745/',
    rawOutline: [
      '1 Scope',
      '2 References',
      '3 Definitions and abbreviations',
      '4 Overview of NG-RAN AI/ML Phase 3',
      '5 Multi-hop trajectory and AI-assisted LTM',
      '6 Inter-CU coordination and signaling enhancements',
      '7 Conclusions'
    ],
    rawExcerpt:
      '3GPP TR 38.745 (Rel-20): Phase 3 study on AI/ML for NG-RAN focusing on multi-hop UE trajectory prediction, AI/ML-assisted L1/L2 Triggered Mobility (LTM), intra-CU/inter-CU enhancements, and candidate cell ranking.'
  },
  {
    id: 'tr-33-877',
    code: 'TR 33.877',
    shortTitle: 'NG-RAN AI/ML 보안',
    officialTitle: 'Study on the security aspects of Artificial Intelligence (AI)/Machine Learning (ML) for the Next Generation Radio Access Network (NG-RAN)',
    body: '3GPP',
    docType: 'TR',
    category: 'ai-ran-tr',
    subCategory: '3GPP AI-RAN 직접 관련 TR',
    stratum: 'nwdaf-security',
    release: 'Rel-18',
    workingGroup: 'SA3',
    status: 'Published',
    priority: 'P1',
    summary:
      'NG-RAN에 AI/ML을 도입할 때 발생하는 고유 보안 위협(데이터 포이즈닝, 적대적 회피 공격, 모델 탈취·변조, UE 프라이버시 유출)을 분석하고 보안 요구사항 및 대응책을 정의한 SA3 연구 보고서.',
    whyItMatters:
      'AI-RAN이 실제 상용망에 배치되려면 모델 무결성과 데이터 신뢰성이 보장되어야 하므로 38.843/38.743 설계 시 반드시 함께 검토해야 하는 보안 축이다.',
    keyPillars: [
      {
        title: 'Data Poisoning & Evasion Defense',
        detail: '악의적 UE 측정 보고로 인한 학습 데이터 오염(Poisoning) 및 추론 교란(Evasion) 탐지.'
      },
      {
        title: 'Model Transfer Integrity',
        detail: 'UE-gNB 또는 OAM-gNB 간 AI/ML 모델 전송 시 무결성·기밀성·인증 보호.'
      },
      {
        title: 'Privacy Preservation',
        detail: '학습용 UE 위치·트래픽 데이터의 익명화 및 연합학습 환경 프라이버시 보호.'
      }
    ],
    clauses: [
      {
        section: '§4',
        title: 'Threat Landscape for NG-RAN AI/ML',
        summary: '에어 인터페이스 및 NG-RAN 데이터 수집·학습·추론 단계별 공격 표면 분류.'
      },
      {
        section: '§5',
        title: 'Key Issues & Security Requirements',
        summary: '모델 접근 제어, 적대적 입력 완화, 신뢰할 수 있는 데이터 파이프라인 요구사항.'
      },
      {
        section: '§6',
        title: 'Potential Security Solutions',
        summary: 'RRC/Xn/OAM 계층의 보호 메커니즘 및 이상 탐지 검증 절차.'
      }
    ],
    keyTakeaways: [
      '무선 환경에서는 비정상 UE의 허위 CSI/RSRP 보고가 곧바로 모델 포이즈닝 공격 벡터가 된다.',
      '코어망 AI 보안(33.784, 33.785) 및 서비스 보안(33.898)과 함께 3GPP AI 보안 3각 축을 형성한다.'
    ],
    upstream: ['tr-38-843'],
    downstream: ['tr-38-743', 'tr-38-745'],
    related: ['tr-33-784', 'tr-33-898', 'ts-33-521'],
    correlationNote: 'TR 38.843/38.743의 RAN AI/ML 유스케이스에 대한 SA3 보안 위협 분석 및 보호 대책.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=33.877',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/33_series/33.877/',
    rawOutline: [
      '1 Scope',
      '2 References',
      '3 Definitions and abbreviations',
      '4 NG-RAN AI/ML security architecture assumptions',
      '5 Key issues (Poisoning, Model theft, Evasion, Privacy)',
      '6 Solutions and evaluation',
      '7 Conclusions'
    ],
    rawExcerpt:
      '3GPP TR 33.877 (Rel-18): SA3 study addressing security threats and countermeasures for AI/ML in NG-RAN, including data poisoning, adversarial evasion attacks, secure model transfer, and UE privacy.'
  },

  // =========================================================================
  // 3. 3GPP AI/ML 관련 TS (5개)
  // =========================================================================
  {
    id: 'ts-23-482',
    code: 'TS 23.482',
    shortTitle: 'AIML Enablement Service 아키텍처',
    officialTitle: 'Functional architecture and information flows for AIML Enablement Service',
    body: '3GPP',
    docType: 'TS',
    category: 'normative-ts',
    subCategory: '3GPP AI/ML 관련 규범 TS',
    stratum: '3gpp-core-service',
    release: 'Rel-19',
    workingGroup: 'SA6',
    status: 'Published',
    priority: 'P1',
    summary:
      '응용 계층에서 AI/ML 서비스를 지원하기 위한 AIML Enablement(AIMLE) 기능 아키텍처와 정보 흐름을 규범화한 Stage 2 표준. 분할 추론(Split AI/ML), 연합학습(FL), 모델 배포 및 SEAL 연계를 정의한다.',
    whyItMatters:
      'TR 23.700-82 연구가 실제 규범 표준(TS)으로 확정된 핵심 문서이며, 24.560 및 29.482 Stage 3 프로토콜의 직접적 상위 규격이다.',
    keyPillars: [
      {
        title: 'AIMLE Server & Client Architecture',
        detail: 'SEAL 플랫폼 위에서 동작하는 AIMLE 서버/클라이언트 및 VAL 서버 간 기준점(Reference Points) 정의.'
      },
      {
        title: 'Federated Learning & Split Inference',
        detail: '단말-엣지 간 연합학습 라운드 오케스트레이션, 참여자 선택 및 분할 연산 오프로딩 절차.'
      },
      {
        title: 'Model Distribution & Lifecycle',
        detail: '네트워크 상태 인식 기반 AI 모델 다운로드, 버전 관리 및 성능 피드백 수집.'
      }
    ],
    clauses: [
      { section: '§4', title: 'Architectural Requirements', summary: 'AIMLE 서비스가 지원해야 하는 일반·연합학습·분할 추론 요구사항.' },
      { section: '§5', title: 'Functional Architecture & Reference Points', summary: 'AIMLE-C, AIMLE-S 및 SEAL/5GC(CAPIF/NEF) 연동 구조.' },
      { section: '§6', title: 'Procedures & Information Flows', summary: 'FL 멤버십 등록, 모델 배포, 분할 추론 세션 관리 시퀀스.' }
    ],
    keyTakeaways: [
      'Application-layer AI Enablement의 Stage 2 기준 문서로서, Stage 3인 TS 24.560 및 TS 29.482와 1:1 매핑된다.',
      'TR 23.700-83(Phase 2) 및 TR 33.786(AIMLE 보안)이 이 아키텍처를 확장한다.'
    ],
    upstream: ['tr-23-700-82'],
    downstream: ['ts-24-560', 'ts-29-482', 'tr-23-700-83', 'tr-33-786'],
    related: ['tr-22-850', 'ts-29-530'],
    correlationNote: 'TR 23.700-82의 연구 결과를 규범화한 SA6 Stage 2 표준으로, Stage 3 프로토콜(24.560/29.482)의 모체.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=23.482',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/23_series/23.482/',
    rawOutline: [
      '1 Scope',
      '2 References',
      '3 Definitions and abbreviations',
      '4 Architectural requirements',
      '5 Functional model and reference points',
      '6 Functionalities and information flows',
      '7 Security and privacy aspects'
    ],
    rawExcerpt:
      '3GPP TS 23.482 (Rel-19): Specifies functional architecture, reference points, and information flows for AIML Enablement (AIMLE) Service over SEAL to support federated learning, split AI/ML, and model distribution.'
  },
  {
    id: 'ts-24-560',
    code: 'TS 24.560',
    shortTitle: 'AIML Services / SEAL 프로토콜',
    officialTitle: 'Artificial Intelligence Machine Learning (AIML) Services - Service Enabler Architecture Layer for Verticals (SEAL); Protocol Specification; Stage 3',
    body: '3GPP',
    docType: 'TS',
    category: 'normative-ts',
    subCategory: '3GPP AI/ML 관련 규범 TS',
    stratum: '3gpp-core-service',
    release: 'Rel-19',
    workingGroup: 'CT1',
    status: 'Published',
    priority: 'P2',
    summary:
      'SEAL 기반 AIML 서비스의 UE 측 클라이언트(AIMLE-C)와 네트워크 측 서버(AIMLE-S) 간 Stage 3 시그널링 프로토콜과 메시지 포맷을 정의한 규격.',
    whyItMatters:
      'TS 23.482 아키텍처의 UE-네트워크(AIMLE-UU) 간 실제 HTTP/JSON·SIP/시그널링 메시지 스펙을 확인할 때 참조하는 규범 문서.',
    keyPillars: [
      { title: 'AIMLE-UU Protocol Procedures', detail: 'UE와 AIMLE 서버 간 등록, 모델 요청, FL 참여 제어 메시지.' },
      { title: 'Payload & Content-Type Definitions', detail: '모델 메타데이터, 추론 세션 제어 및 상태 보고 JSON 스키마.' }
    ],
    clauses: [
      { section: '§4', title: 'General Protocol Architecture', summary: 'SEAL 프로토콜 스택 및 전송 계층 바인딩.' },
      { section: '§5', title: 'AIMLE Client-Server Procedures', summary: 'FL 태스크 발견, 참여 수락, 모델 전송 트리거 절차.' }
    ],
    keyTakeaways: [
      'TS 23.482의 UE-facing Stage 3 구현 규격이며, 서버-서버(SBI/API) 쪽은 TS 29.482가 담당한다.'
    ],
    upstream: ['ts-23-482'],
    downstream: [],
    related: ['ts-29-482', 'tr-33-786'],
    correlationNote: 'TS 23.482의 UE-네트워크 구간 Stage 3 프로토콜 명세.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=24.560',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/24_series/24.560/',
    rawOutline: ['1 Scope', '2 References', '3 Definitions', '4 General', '5 AIMLE functional procedures', '6 Message definitions'],
    rawExcerpt:
      '3GPP TS 24.560: Stage 3 protocol specification for AIML Enablement Services over SEAL between UE AIMLE client and AIMLE server.'
  },
  {
    id: 'ts-28-105',
    code: 'TS 28.105',
    shortTitle: 'AI/ML 관리 (OAM)',
    officialTitle: 'Management and orchestration; Artificial Intelligence/Machine Learning (AI/ML) management',
    body: '3GPP',
    docType: 'TS',
    category: 'normative-ts',
    subCategory: '3GPP AI/ML 관련 규범 TS',
    stratum: 'nwdaf-security',
    release: 'Rel-18 / Rel-19',
    workingGroup: 'SA5',
    status: 'Published',
    priority: 'P1',
    summary:
      '5G/NG-RAN/5GC 전반에 걸친 AI/ML 모델 학습(Training), 테스트, 온보딩, 배포, 추론 및 성능/KPI 모니터링을 관리·오케스트레이션(OAM)하는 핵심 규범 표준.',
    whyItMatters:
      'AI-RAN과 NWDAF가 실제 망에서 운영(MLOps)될 때 모델을 어디서 학습시키고 어떻게 배포·감시할지를 규정하는 OAM 표준의 정점이다.',
    keyPillars: [
      {
        title: 'ML Training & Testing MnS',
        detail: '데이터 준비, 모델 학습 요청, 검증/테스트 및 재학습 트리거 관리 서비스(Management Service).'
      },
      {
        title: 'AI/ML Inference & Deployment MnS',
        detail: '학습된 모델의 RAN/CN/NWDAF 노드 배포, 활성화, 롤백 관리.'
      },
      {
        title: 'Closed-Loop Performance Monitoring',
        detail: '추론 정확도 및 모델 드리프트 감지를 위한 IOC/NRM 정보 모델 정의.'
      }
    ],
    clauses: [
      { section: '§4', title: 'Concepts and Overview', summary: '3GPP 관리 시스템 내 AI/ML 학습·추론 생명주기 모델 및 역할.' },
      { section: '§5', title: 'Requirements for AI/ML Management', summary: '데이터 수집, 학습 관리, 모델 전송, 추론 성능 보장 요구사항.' },
      { section: '§6', title: 'Management Services & NRM Solutions', summary: 'MLTrainingRequest, MLFunction, AIMLInference 등 NRM/IOC 및 절차.' }
    ],
    keyTakeaways: [
      'TR 28.908(Rel-18)의 규범화 결과물이며, TR 28.858(Phase 2)과 TR 28.882(Phase 3)를 통해 계속 확장된다.',
      'RAN3(38.743)와 SA2(NWDAF)의 모델 생명주기를 통합 관리하는 상위 OAM 기준이다.'
    ],
    upstream: ['tr-28-908', 'tr-28-858'],
    downstream: ['tr-28-882'],
    related: ['tr-38-843', 'tr-38-743', 'ts-23-288'],
    correlationNote: 'SA5 AI/ML 관리·MLOps 규범 표준으로, RAN AI(38.843/38.743)와 코어 NWDAF(23.288)의 모델 운영을 총괄.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=28.105',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/28_series/28.105/',
    rawOutline: [
      '1 Scope',
      '2 References',
      '3 Definitions and abbreviations',
      '4 Concepts and overview',
      '5 Requirements',
      '6 Management solutions and NRM',
      '7 Use cases and procedures'
    ],
    rawExcerpt:
      '3GPP TS 28.105: Normative SA5 specification defining AI/ML management services (MnS), NRM information object classes, closed-loop ML training, deployment, inference control, and accuracy monitoring.'
  },
  {
    id: 'ts-29-482',
    code: 'TS 29.482',
    shortTitle: 'AIMLE Services / SEAL Stage 3',
    officialTitle: 'Service Enabler Architecture Layer for Verticals (SEAL); Artificial Intelligence Machine Learning Enablement (AIMLE) Services; Stage 3',
    body: '3GPP',
    docType: 'TS',
    category: 'normative-ts',
    subCategory: '3GPP AI/ML 관련 규범 TS',
    stratum: '3gpp-core-service',
    release: 'Rel-19',
    workingGroup: 'CT3',
    status: 'Published',
    priority: 'P2',
    summary:
      'AIMLE 서버가 VAL 서버 및 외부 응용 기능에 제공하는 RESTful OpenAPI 기반 서비스 API와 데이터 모델을 정의한 Stage 3 규격.',
    whyItMatters:
      '응용 계층 AI 오케스트레이션(연합학습 코디네이션, 모델 배포 상태 구독 등)을 실제 HTTP/2 + JSON API로 구현할 때 참조한다.',
    keyPillars: [
      { title: 'AIMLE Northbound APIs', detail: 'VAL 서버가 FL 작업 생성·모니터링·모델 관리를 호출하는 REST 리소스.' },
      { title: 'OpenAPI 3.0 Data Models', detail: 'AIML 태스크 설명자, 참여자 필터 및 성능 이벤트 스키마.' }
    ],
    clauses: [
      { section: '§4', title: 'Overview of AIMLE Services', summary: '서비스 목록 및 TS 23.482 기준점 매핑.' },
      { section: '§5', title: 'API Definitions & Data Types', summary: 'HTTP 메서드, URI 구조, 상태 코드 및 JSON 데이터 모델.' }
    ],
    keyTakeaways: [
      'TS 23.482(Stage 2)의 네트워크/서버 간 API 구현 규격(CT3)으로, CT1의 TS 24.560과 한 쌍을 이룬다.'
    ],
    upstream: ['ts-23-482'],
    downstream: [],
    related: ['ts-24-560', 'ts-29-530'],
    correlationNote: 'TS 23.482의 서버/API 구간 Stage 3 명세.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=29.482',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/29_series/29.482/',
    rawOutline: ['1 Scope', '2 References', '3 Definitions', '4 Overview', '5 AIMLE APIs', 'Annex A OpenAPI'],
    rawExcerpt:
      '3GPP TS 29.482: Stage 3 RESTful API specification for SEAL Artificial Intelligence Machine Learning Enablement (AIMLE) Services.'
  },
  {
    id: 'ts-29-530',
    code: 'TS 29.530',
    shortTitle: '5GS AF AI/ML Services',
    officialTitle: '5G System; Application Function Artificial Intelligence/Machine Learning (AI/ML) Services; Stage 3',
    body: '3GPP',
    docType: 'TS',
    category: 'normative-ts',
    subCategory: '3GPP AI/ML 관련 규범 TS',
    stratum: '3gpp-core-service',
    release: 'Rel-19',
    workingGroup: 'CT3',
    status: 'Published',
    priority: 'P2',
    summary:
      '5G 시스템에서 Application Function(AF)과 코어 네트워크(NEF/NWDAF 등)가 AI/ML 관련 서비스 정보·모델/데이터 전송 지원을 주고받기 위한 Stage 3 SBI/API 규격.',
    whyItMatters:
      '외부 AI/ML 애플리케이션(AF)과 5GC 코어(TR 23.700-84 / TS 23.288)를 연결하는 실제 5GC SBA 프로토콜 바인딩을 제공한다.',
    keyPillars: [
      { title: 'Naf_AIML / Core Exposure APIs', detail: 'AF가 코어망으로부터 AI/ML 지원 및 네트워크 상태 정보를 주고받는 SBI 정의.' },
      { title: '5GC SBA Integration', detail: 'HTTP/2, JSON, OAuth2 기반 5G Service-Based Architecture 준수.' }
    ],
    clauses: [
      { section: '§4', title: 'AF AI/ML Services Overview', summary: 'SBA 상의 AF AI/ML 서비스 역할 및 참조 구조.' },
      { section: '§5', title: 'Service Operations & Data Model', summary: '구독/알림, 모델·학습 지원 오퍼레이션 및 OpenAPI 스키마.' }
    ],
    keyTakeaways: [
      '코어망 AI 지원(23.700-84)과 NWDAF(29.520) 사이에서 AF 관점의 Stage 3 인터페이스를 제공한다.'
    ],
    upstream: ['tr-23-700-84', 'tr-23-700-80'],
    downstream: [],
    related: ['ts-29-520', 'ts-29-482'],
    correlationNote: '5GC 코어와 AF 간 AI/ML 서비스 연동을 규정하는 CT3 Stage 3 SBI 명세.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=29.530',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/29_series/29.530/',
    rawOutline: ['1 Scope', '2 References', '3 Definitions', '4 Overview', '5 Service definitions', '6 API & OpenAPI'],
    rawExcerpt:
      '3GPP TS 29.530: Stage 3 specification for 5GS Application Function AI/ML Services over Service-Based Interfaces.'
  },

  // =========================================================================
  // 4. AI-RAN 운용 기반 NWDAF 관련 3GPP 문서 (6개)
  // =========================================================================
  {
    id: 'ts-23-288',
    code: 'TS 23.288',
    shortTitle: 'NWDAF 아키텍처',
    officialTitle: 'Architecture enhancements for 5G System (5GS) to support network data analytics services',
    body: '3GPP',
    docType: 'TS',
    category: 'nwdaf-baseline',
    subCategory: 'AI-RAN 운용 기반 NWDAF 문서',
    stratum: 'nwdaf-security',
    release: 'Rel-16 → Rel-19',
    workingGroup: 'SA2',
    status: 'Published',
    priority: 'P1',
    summary:
      '5G 코어 내 네트워크 데이터 수집과 AI/ML 분석의 심장인 NWDAF의 공식 아키텍처 표준. AnLF(추론)와 MTLF(모델 학습)의 논리 분리, DCCF/MFAF/ADRF 데이터 파이프라인, 그리고 다양한 Analytics ID를 정의한다.',
    whyItMatters:
      '문서 제목에 AI는 없지만, 3GPP 표준 내에서 실제 AI/ML 학습·추론 파이프라인이 가장 성숙하게 규범화된 기반 문서다. 23.700-84/04와 AI-RAN 운영 자동화의 기준점이 된다.',
    keyPillars: [
      { title: 'AnLF & MTLF Separation', detail: '추론 전담(Analytics Logical Function)과 모델 학습·배포 전담(Model Training Logical Function)의 분리 및 연합학습 지원.' },
      { title: 'Data Pipeline (DCCF / MFAF / ADRF)', detail: '중복 데이터 수집 방지(DCCF), 메시징 적응(MFAF), 이력 저장소(ADRF) 아키텍처.' },
      { title: 'Analytics IDs & ML Model Provisioning', detail: 'UE 이동성, 슬라이스 부하, 혼잡, QoS 지속성 등 수십 종의 표준 Analytics ID와 모델 공유.' }
    ],
    clauses: [
      { section: '§4-5', title: 'NWDAF Functional Architecture & Roaming', summary: 'AnLF/MTLF, DCCF, ADRF, MFAF 구성요소 및 홈-방문망 간 분석 연계.' },
      { section: '§6', title: 'Procedures for Analytics & ML Model Sharing', summary: 'Analytics 구독/요청 및 MTLF 간 모델 학습·공유(Federated Learning) 절차.' },
      { section: '§6.X', title: 'Standardized Analytics IDs', summary: 'Observed Service Experience, UE Mobility, Abnormal Behaviour, Network Performance 등 상세 정의.' }
    ],
    keyTakeaways: [
      'NWDAF의 MTLF/AnLF 분리는 3GPP에서 가장 먼저 정립된 AI 모델 학습/추론 분리 패턴이다.',
      'TR 23.700-84 및 23.700-04를 이해하려면 TS 23.288의 AnLF/MTLF·DCCF·ADRF 구조가 선행되어야 한다.'
    ],
    upstream: [],
    downstream: ['ts-29-520', 'ts-29-552', 'ts-33-521', 'tr-23-700-84', 'tr-23-700-04'],
    related: ['tr-28-864', 'tr-28-877', 'ts-28-105'],
    correlationNote: '5GC 내장 AI/ML 분석의 Stage 2 기준 규격. NWDAF 관리(28.864/28.877), SBI(29.520/29.552), 보안(33.521)의 모체.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=23.288',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/23_series/23.288/',
    rawOutline: [
      '1-3 Scope, References, Definitions',
      '4 Architectural concepts (AnLF, MTLF, DCCF, MFAF, ADRF)',
      '5 Functional description and reference points',
      '6 Procedures for data collection, analytics, and ML model provisioning',
      '7 Security and privacy aspects'
    ],
    rawExcerpt:
      '3GPP TS 23.288: Defines 5GS architecture enhancements for network data analytics services, specifying NWDAF separation into AnLF and MTLF, data collection coordination (DCCF/ADRF), and ML model training/sharing.'
  },
  {
    id: 'tr-28-864',
    code: 'TR 28.864',
    shortTitle: 'NWDAF 관리 Phase 1',
    officialTitle: 'Study on Enhancement of the management aspects related to NetWork Data Analytics Functions (NWDAF)',
    body: '3GPP',
    docType: 'TR',
    category: 'nwdaf-baseline',
    subCategory: 'AI-RAN 운용 기반 NWDAF 문서',
    stratum: 'nwdaf-security',
    release: 'Rel-17 / Rel-18',
    workingGroup: 'SA5',
    status: 'Published',
    priority: 'P2',
    summary:
      'NWDAF 인스턴스 및 AnLF/MTLF/DCCF/ADRF 구성요소에 대한 OAM(SA5) 관리, 프로비저닝, 성능 감시 및 폐쇄 루프 자동화 연계를 연구한 Phase 1 보고서.',
    whyItMatters:
      'NWDAF를 단순 코어 NF가 아닌 OAM 관리 대상(MnS)으로 다루며, TS 28.105 AI/ML 관리 체계와 맞물리는 연결 고리다.',
    keyPillars: [
      { title: 'NWDAF Provisioning & NRM', detail: 'AnLF/MTLF 배치 및 능력(Analytics ID 지원 범위) 관리를 위한 NRM 요구사항.' },
      { title: 'Performance & Fault Management', detail: 'NWDAF 예측 정확도 및 데이터 파이프라인 지연 모니터링.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Use Cases & Management Requirements', summary: 'NWDAF 배치·확장·성능 감시 유스케이스.' },
      { section: '§6', title: 'Potential Solutions', summary: 'OAM NRM 확장 및 폐쇄 루프 오케스트레이션 연계.' }
    ],
    keyTakeaways: [
      'NWDAF 운영 자동화의 기초를 다진 후 Phase 2(TR 28.877)로 이어진다.'
    ],
    upstream: ['ts-23-288'],
    downstream: ['tr-28-877'],
    related: ['ts-28-105', 'tr-28-908'],
    correlationNote: 'TS 23.288의 NWDAF 기능을 SA5 OAM 관리 관점에서 해석한 Phase 1 연구.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=28.864',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/28_series/28.864/',
    rawOutline: ['1-3 Scope & Definitions', '4 Use cases', '5 Requirements', '6 Solutions', '7 Conclusions'],
    rawExcerpt:
      '3GPP TR 28.864: SA5 study on management and orchestration enhancements for NWDAF, covering AnLF/MTLF provisioning, capability exposure, and monitoring.'
  },
  {
    id: 'tr-28-877',
    code: 'TR 28.877',
    shortTitle: 'NWDAF 관리 Phase 2',
    officialTitle: 'Study on Enhancement of the management aspects related to Network Data Analytics Functions (NWDAF) Phase 2',
    body: '3GPP',
    docType: 'TR',
    category: 'nwdaf-baseline',
    subCategory: 'AI-RAN 운용 기반 NWDAF 문서',
    stratum: 'nwdaf-security',
    release: 'Rel-18 / Rel-19',
    workingGroup: 'SA5',
    status: 'Published',
    priority: 'P2',
    summary:
      'NWDAF 관리 Phase 2 연구로, 다중 벤더 NWDAF 간 연합학습 관리, ADRF/DCCF 자원 관리, 그리고 OAM MDAS(Management Data Analytics Service)와의 정합성을 다룬다.',
    whyItMatters:
      '코어 분석(NWDAF)과 관리 계층 분석(MDAS) 및 AI/ML 관리(TS 28.105)가 융합되는 지점을 이해하는 데 중요하다.',
    keyPillars: [
      { title: 'FL Management across NWDAFs', detail: '분산 NWDAF 간 모델 학습 협업에 대한 OAM 제어.' },
      { title: 'MDAS & NWDAF Alignment', detail: 'RAN/OAM 데이터와 코어 분석 데이터의 상호 보완 및 중복 제거.' }
    ],
    clauses: [
      { section: '§4', title: 'Phase 2 Scenarios', summary: '연합학습 관리, ADRF 수명주기, 다중 도메인 분석 연계.' },
      { section: '§5-6', title: 'Requirements & Solutions', summary: 'NRM/IOC 개선안 및 TS 28.105 연계 방안.' }
    ],
    keyTakeaways: [
      'OAM 계층의 AI-RAN 자동화와 코어 NWDAF 계층이 만나는 교차점 문서.'
    ],
    upstream: ['tr-28-864', 'ts-23-288'],
    downstream: [],
    related: ['ts-28-105', 'tr-28-858'],
    correlationNote: 'TR 28.864의 후속으로 연합학습·MDAS 연계를 포함한 NWDAF 관리 고도화.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=28.877',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/28_series/28.877/',
    rawOutline: ['1-3 Scope', '4 Use cases', '5 Requirements', '6 Solutions', '7 Conclusions'],
    rawExcerpt:
      '3GPP TR 28.877: Phase 2 study on NWDAF management enhancements addressing federated learning orchestration, ADRF/DCCF management, and MDAS alignment.'
  },
  {
    id: 'ts-29-520',
    code: 'TS 29.520',
    shortTitle: 'NWDAF 서비스 (Stage 3)',
    officialTitle: '5G System; Network Data Analytics Services; Stage 3',
    body: '3GPP',
    docType: 'TS',
    category: 'nwdaf-baseline',
    subCategory: 'AI-RAN 운용 기반 NWDAF 문서',
    stratum: 'nwdaf-security',
    release: 'Rel-16 → Rel-19',
    workingGroup: 'CT3',
    status: 'Published',
    priority: 'P2',
    summary:
      'NWDAF가 제공하는 Nnwdaf_EventsSubscription, Nnwdaf_AnalyticsInfo, Nnwdaf_MLModelProvision 등 Stage 3 SBA/OpenAPI 명세를 정의한 규범 표준.',
    whyItMatters:
      '실제 5GC/AF/RAN 연동 시스템에서 NWDAF API를 호출하거나 ML 모델을 프로비저닝할 때 사용하는 정확한 JSON/HTTP2 인터페이스 명세다.',
    keyPillars: [
      { title: 'Nnwdaf_EventsSubscription & AnalyticsInfo', detail: '실시간 이벤트 구독·알림 및 온디맨드 분석 결과 조회 API.' },
      { title: 'Nnwdaf_MLModelProvision & Training', detail: '학습된 ML 모델 파일/메타데이터 구독 및 전달 API.' }
    ],
    clauses: [
      { section: '§4-5', title: 'Nnwdaf_EventsSubscription & AnalyticsInfo API', summary: '구독 리소스, 필터, 출력 분석 데이터 구조.' },
      { section: '§6', title: 'Nnwdaf_MLModelProvision & DataManagement', summary: 'ML 모델 URI/바이너리 전달 및 정확도 피드백 스키마.' }
    ],
    keyTakeaways: [
      'TS 23.288의 모든 NWDAF 기능이 실제 OpenAPI 3.0 스펙으로 구현되어 있는 표준.'
    ],
    upstream: ['ts-23-288'],
    downstream: ['ts-29-552'],
    related: ['ts-29-530'],
    correlationNote: 'TS 23.288의 Stage 3 SBI API 명세.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=29.520',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/29_series/29.520/',
    rawOutline: ['1-3 Scope', '4 Nnwdaf_EventsSubscription', '5 Nnwdaf_AnalyticsInfo', '6 Nnwdaf_MLModelProvision', 'Annex OpenAPI'],
    rawExcerpt:
      '3GPP TS 29.520: Stage 3 SBI APIs for NWDAF including Nnwdaf_EventsSubscription, Nnwdaf_AnalyticsInfo, and Nnwdaf_MLModelProvision.'
  },
  {
    id: 'ts-29-552',
    code: 'TS 29.552',
    shortTitle: 'NWDAF 시그널링 플로우',
    officialTitle: '5G System; Network Data Analytics signalling flows; Stage 3',
    body: '3GPP',
    docType: 'TS',
    category: 'nwdaf-baseline',
    subCategory: 'AI-RAN 운용 기반 NWDAF 문서',
    stratum: 'nwdaf-security',
    release: 'Rel-17 → Rel-19',
    workingGroup: 'CT3',
    status: 'Published',
    priority: 'P2',
    summary:
      'NWDAF, DCCF, MFAF, ADRF 및 소비자 NF(AMF, SMF, PCF, NEF, AF) 간 HTTP/2 기반 상세 시그널링 호출 시퀀스를 정리한 Stage 3 규범 문서.',
    whyItMatters:
      '데이터 수집부터 학습(MTLF), 저장(ADRF), 추론(AnLF), 결과 전달까지의 end-to-end 메시지 흐름을 시퀀스 다이어그램 수준으로 확인할 수 있다.',
    keyPillars: [
      { title: 'End-to-End Call Flows', detail: '소비자 NF 구독 → DCCF 수집 조정 → ADRF 저장 → AnLF 추론 통지 시퀀스.' },
      { title: 'Model Provisioning Flows', detail: 'MTLF-AnLF 간 ML 모델 등록, 발견(NRF), 구독 및 업데이트 플로우.' }
    ],
    clauses: [
      { section: '§4', title: 'Analytics Subscription & Request Flows', summary: '단일/다중 NWDAF 협업 및 로밍 시그널링 시퀀스.' },
      { section: '§5', title: 'DCCF / ADRF / MFAF Data Flows', summary: '데이터 중복 수집 제거 및 대용량 스트리밍 처리 플로우.' }
    ],
    keyTakeaways: [
      'TS 29.520(API 정의)과 함께 읽어야 실제 프로토콜 동작 순서가 명확히 잡힌다.'
    ],
    upstream: ['ts-23-288', 'ts-29-520'],
    downstream: [],
    related: ['ts-29-530'],
    correlationNote: 'TS 29.520 API들이 실제 네트워크 엔티티 간에 교환되는 시그널링 시퀀스 명세.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=29.552',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/29_series/29.552/',
    rawOutline: ['1-3 Scope', '4 Analytics flows', '5 Data collection & ADRF flows', '6 ML model provisioning flows'],
    rawExcerpt:
      '3GPP TS 29.552: Stage 3 signalling flows among NWDAF (AnLF/MTLF), DCCF, MFAF, ADRF, and 5GC consumer network functions.'
  },
  {
    id: 'ts-33-521',
    code: 'TS 33.521',
    shortTitle: 'NWDAF 보안 (SCAS)',
    officialTitle: '5G Security Assurance Specification (SCAS); Network Data Analytics Function (NWDAF)',
    body: '3GPP',
    docType: 'TS',
    category: 'nwdaf-baseline',
    subCategory: 'AI-RAN 운용 기반 NWDAF 문서',
    stratum: 'nwdaf-security',
    release: 'Rel-17 / Rel-18',
    workingGroup: 'SA3',
    status: 'Published',
    priority: 'P3',
    summary:
      'NWDAF 네트워크 장비 클래스에 대한 보안 보증 요구사항(SCAS)과 NESAS 검증 테스트 케이스를 규정한 표준.',
    whyItMatters:
      '상용 NWDAF 구축 및 보안 적합성 평가(NESAS/SCAS) 시 필수 검증 항목을 제공한다.',
    keyPillars: [
      { title: 'NWDAF-Specific Security Requirements', detail: '데이터 수집 인증, 모델 무결성 검증, 민감 가입자 데이터 보호.' },
      { title: 'SCAS Test Cases', detail: '접근 제어, SBI 로깅, 취약점 하드닝 검증 절차.' }
    ],
    clauses: [
      { section: '§4', title: 'NWDAF-Specific Security Requirements & Test Cases', summary: '분석 데이터 노출 및 모델 접근 통제 검증 항목.' }
    ],
    keyTakeaways: [
      'TR 33.877/33.784가 연구 단계의 위협 분석이라면 TS 33.521은 실제 제품 인증용 규범 테스트 케이스다.'
    ],
    upstream: ['ts-23-288'],
    downstream: [],
    related: ['tr-33-877', 'tr-33-784'],
    correlationNote: 'NWDAF 제품군에 대한 SA3 보안 보증(SCAS) 테스트 명세.',
    portalUrl: 'https://portal.3gpp.org/#/specifications?search=33.521',
    archiveUrl: 'https://www.3gpp.org/ftp/Specs/archive/33_series/33.521/',
    rawOutline: ['1-3 Scope', '4 NWDAF-specific security functional requirements and test cases'],
    rawExcerpt:
      '3GPP TS 33.521: 5G Security Assurance Specification (SCAS) defining security requirements and test cases for NWDAF network products.'
  }
];
