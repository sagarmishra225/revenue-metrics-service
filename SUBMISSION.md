# Submission: Full-Stack Backend Assignment (Problem Statement 2)

## 1. Live Deployment Details

The solution is deployed and running on Render's free tier:

*   **Service Name:** `revenue-metrics-service`
*   **Base URL:** `https://revenue-metrics-service-bjlz.onrender.com`
*   **Health Check Endpoint:** [https://revenue-metrics-service-bjlz.onrender.com/health](https://revenue-metrics-service-bjlz.onrender.com/health)
*   **Summary Endpoint:** [https://revenue-metrics-service-bjlz.onrender.com/metrics/revenue/summary?start=2024-01-01&end=2024-12-31](https://revenue-metrics-service-bjlz.onrender.com/metrics/revenue/summary?start=2024-01-01&end=2024-12-31)
*   **Weekly Breakdown Endpoint:** [https://revenue-metrics-service-bjlz.onrender.com/metrics/revenue/breakdown?start=2024-01-01&end=2024-12-31&groupBy=week](https://revenue-metrics-service-bjlz.onrender.com/metrics/revenue/breakdown?start=2024-01-01&end=2024-12-31&groupBy=week)

---

## 2. GitHub Repository

*   **Public Repository Link:** [https://github.com/sagarmishra225/revenue-metrics-service](https://github.com/sagarmishra225/revenue-metrics-service)
*   The repository includes a comprehensive `README.md` with:
    *   Step-by-step local setup instructions.
    *   API contracts and examples.
    *   Architectural choices (such as the allow-list model and why exclusion lists fail).
    *   Tradeoffs made during design.

---

## 3. Demo Video (5 minutes max)

*   **Video Link:** `[Insert your Loom/Drive demo video link here]`
*   *Suggested Video Flow:*
    1.  **Overview:** Show the codebase structure and run `npm test` to demonstrate all 41 test cases passing.
    2.  **API Live Run:** Hit the `/summary` and `/breakdown` endpoints on the live Render URL. Show that the numbers are identical (₹78,495.00 / 7,849,500 paise) and consistent.
    3.  **Failure/Edge Case Demo:** Mention how the allow-list protects against unknown statuses. For example, explain that if a source introduces a new status like `cleared` or `settled`, it is safely ignored (mapped to `UNKNOWN`) rather than leaking into revenue, until explicitly added to the code allow-list. Show this validation passing in `test/normalizer.test.js`.
    4.  **Guard Test:** Show `test/duplicateGuard.test.js` and explain how it prevents developers from writing duplicate revenue-calculating SQL in other files, keeping the metrics unified.

---

## 4. Architectural Highlights & Tradeoffs

1.  **Strict Status Allow-List:** Instead of subtracting invalid statuses (exclusion list), we explicitly map accepted raw statuses from source systems to the canonical `COLLECTED` status. Any unknown/unmapped status defaults to `UNKNOWN` and is excluded from calculations.
2.  **Single Source of Truth (Zero Drift):** Both API views delegate to the same function `computeRevenue()` in `src/metrics/revenueQuery.js` which performs a single SQL database query. They cannot drift because they share the query logic and underlying rows.
3.  **Duplicate Guard Invariant:** A Node-based test scanning suite (`duplicateGuard.test.js`) verifies that the string pattern for calculating collected revenue exists in *exactly one file* in the codebase, preventing code duplication.
4.  **IPv4 Supabase Pooler Integration:** Handled Render's lack of outbound IPv6 support by routing connection pools to Supabase's Sydney pooler (`aws-0-ap-southeast-2.pooler.supabase.com:6543`), ensuring highly reliable performance.
5.  **Timezone Consistency:** Grouping logic (daily/weekly) uses `Asia/Kolkata` timezone representation directly in PostgreSQL queries so data slices are timezone-consistent.

---

## 5. Sources & References

*   **Stripe SDK & PaymentIntents API Docs:** For setting up test mode data pulls.
*   **Supabase Supavisor Documentation:** For solving the IPv6/IPv4 network incompatibility on Render.
*   **PostgreSQL Grouping & formatting:** For building consistent, parameterized, timezone-safe SQL slicing queries (`DATE_TRUNC`, `TO_CHAR`).
*   **Chai & Mocha:** For setup testing strategies and Sinon DB-query stubbing.

---

## 6. AI Usage

*   **AI Assistant Used:** Antigravity (Google DeepMind) / Claude 3.5 Sonnet
*   **Chat History / Export Link:** `[Insert your shared conversation/chat history link here]`
