# M6 — Reports, Dashboard & Audit: Test Cases

## Unit tests
| ID | Case | Expected | Req |
|---|---|---|---|
| RPT-U-01 | visitor-log query by date range (local TZ boundaries) | includes visits whose local date in range | FR-26 |
| RPT-U-02 | visitor-log row mapping | visitor, host, in/out (local), badge no., status; ID masked | FR-26, NFR-4 |
| RPT-U-03 | host scope | host sees only own visits; admin all | RP-5 |
| RPT-U-04 | xlsx export | workbook has header row + N data rows | FR-26 |
| RPT-U-05 | pdf export | non-empty PDF buffer, correct content-type | FR-26 |
| RPT-U-06 | room utilization | booked minutes / office minutes per room; cancelled excluded; released counts actual time | FR-27 |
| RPT-U-07 | no-show rate | NO_SHOW / (all non-cancelled) per day | FR-27 |
| RPT-U-08 | dashboard counts | expected, checked-in, checked-out, overstays, rooms in use now | RP-4 |
| RPT-U-09 | audit diff builder | only changed fields; sensitive fields redacted | FR-28 |
| RPT-U-10 | auditLogger middleware / service in tx | rollback of business op → no audit row | FR-28 |

## Integration tests
| ID | Scenario | Steps | Expected | Req |
|---|---|---|---|---|
| RPT-I-01 | Daily log JSON | seed 5 visits mixed statuses; GET `/reports/visitor-log?from&to` | 5 rows, correct times | FR-26 |
| RPT-I-02 | Export xlsx | `format=xlsx` | 200, xlsx content-type, parse → rows match JSON | FR-26 |
| RPT-I-03 | Export pdf | `format=pdf` | 200, application/pdf | FR-26 |
| RPT-I-04 | Host scope | host1 calls log | only host1's visits | RP-5 |
| RPT-I-05 | Guard access | GUARD calls reports | 403 | NFR-3 |
| RPT-I-06 | Utilization | seed bookings 4 h of 10 h for room | 40 % | FR-27 |
| RPT-I-07 | Audit trail | create → update → cancel visit; GET `/audit-logs?entity=Visit&entityId=` | 3 rows in order with actor + diff | FR-28 |
| RPT-I-08 | Audit immutability | attempt PATCH/DELETE `/audit-logs/:id` | 404/405 | FR-28 |
| RPT-I-09 | No plaintext ID in export | export after check-in | ID masked | NFR-4 |

## Frontend unit tests
| ID | Case | Expected |
|---|---|---|
| RPT-FE-01 | VisitorLog DataTable | filters update query params and refetch |
| RPT-FE-02 | Export buttons | trigger download with correct `format` |
| RPT-FE-03 | Dashboard cards | render counts; skeleton while loading |
