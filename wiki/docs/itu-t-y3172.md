---
id: itu-t-y3172
code: ITU-T Y.3172
body: ITU-T
docType: Recommendation
category: itu-t
release: 2019-06 (SG13)
workingGroup: ITU-T SG13
status: In Force
priority: P1
portalUrl: https://www.itu.int/rec/T-REC-Y.3172/en
archiveUrl: https://www.itu.int/rec/T-REC-Y.3172-201906-I/en
updatedAt: 2026-09-28T00:00:00Z
---

# ITU-T Y.3172 — 미래 네트워크 ML 아키텍처 프레임워크

> **Official Title:** Architectural framework for machine learning in future networks including IMT-2020  
> **Classification:** ITU-T AI/ML 네트워크 아키텍처 · **Working Group:** ITU-T SG13 · **Release:** 2019-06 (SG13) · **Status:** In Force

## 핵심 요약 (Executive Summary)
미래 네트워크(IMT-2020 포함)에 머신러닝을 구조적으로 통합하기 위한 ITU-T SG13의 대표 아키텍처 권고. ML Pipeline(SRC/C/P/A/D), MLFO(Orchestrator), ML Sandbox 개념을 정의했다.

### 왜 중요한가 (Why a 3GPP Expert Needs This)
읽기 순서 7순위이자 핵심 구분 포인트! AI-RAN 논문·보고서에서 자주 인용되지만 ITU-R이 아니라 **ITU-T** 문서다. 3GPP NWDAF/OAM(TS 28.105)과 유사하게 ML Pipeline + MLFO + Sandbox 추상 계층을 제공해 네트워크 ML 아키텍처 관점을 보완한다.

## 주요 기술 기둥 (Key Technical Pillars)
### ML Pipeline (SRC / C / P / A / D)
Data Source(SRC), Collector(C), Preprocessor(P), Model/Analytics(A), Distributor(D)로 구성된 표준 데이터/추론 파이프라인.

### MLFO (ML Function Orchestrator)
다중 ML 파이프라인의 생성·모니터링·체이닝 및 Closed-loop 제어를 담당하는 오케스트레이션 계층.

### ML Sandbox
실제 상용망(Underlay Network)에 배포하기 전에 ML 모델을 격리·훈련·검증하는 샌드박스 환경.

## 주요 항목 및 조항 분석 (Key Clauses)
- **§6 High-Level Architectural Framework**: Management subsystem(MLFO)과 ML Pipeline(Underlay 연동) 구조.
- **§7 ML Pipeline & ML Sandbox**: 데이터 수집-전처리-학습-배포 노드 분리 및 샌드박스 검증 절차.
  > **Expert Highlight:** 3GPP의 Pre-deployment testing(TS 28.105) 및 NWDAF MTLF/AnLF 개념과 비교 학습 시 인사이트가 크다.
- **§8 Integration with IMT-2020 Networks**: 고수준 ML 오버레이가 언더레이 통신망(5G/6G)에 붙는 결합 패턴.

## 3GPP 전문가가 알아야 할 핵심 (Expert Takeaways)
- 절대 ITU-R 문서로 혼동하지 말 것: Y-시리즈는 ITU-T SG13 표준이다.
- MLFO와 ML Sandbox 개념은 3GPP AI-RAN/OAM 아키텍처를 추상 계층에서 보완 설명할 때 표준 레퍼런스로 폭넓게 인용된다.

## 상관관계 및 계보 (Correlations & Lineage)
ITU-R(비전) 및 3GPP(무선/코어 구현)와 달리 네트워크 내 ML 파이프라인·오케스트레이션(MLFO) 추상 아키텍처를 제공하는 ITU-T 권고.

- Upstream: [[itu-t-y3061]]
- Downstream: (Terminal / Leaf Normative or Study Spec)
- Cross-WG Related: [[itu-r-m2160]]
- Cross-WG Related: [[itu-r-m2516]]
- Cross-WG Related: [[tr-38-745]]
- Cross-WG Related: [[ts-28-105]]
- Cross-WG Related: [[ts-23-288]]

## 원문 구조 및 발췌 (Original Document Structure & Excerpt)
- 1-5 Scope, References, Definitions, Abbreviations
- 6 Architectural requirements for ML in future networks
- 7 Architectural framework (ML Pipeline, MLFO, ML Sandbox)
- 8 Integration into IMT-2020 and future networks
- Appendix Use cases

```text
Recommendation ITU-T Y.3172 (Jun 2019): Defines the architectural framework for machine learning in future networks including IMT-2020, introducing ML Pipelines, ML Function Orchestrator (MLFO), and ML Sandbox.
```



## 점진적 학습 · 에이전트 메모 (Incremental Agent Notes)
- (아직 추가된 점진적 메모 없음 — 문서를 드랍하거나 노트를 추가하면 자동 기록됩니다.)
