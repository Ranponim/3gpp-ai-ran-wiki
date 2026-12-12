# 공식 원본 인박스

공식 PDF, DOCX, ZIP 파일과 판 정보를 함께 넣습니다. 예를 들어 `report.pdf` 옆에 `report.pdf.json`을 둡니다.

```json
{"documentId":"itu-r-m2576","editionKey":"R-REP-M.2576-2026"}
```

예약 수집 또는 `npm run wiki:collect`가 해당 판의 공식 원본과 바이트를 대조합니다. 일치한 파일은 메타데이터와 함께 데이터 폴더의 `archive/`로 이동합니다. 확인을 기다리는 파일은 인박스에 남습니다.
