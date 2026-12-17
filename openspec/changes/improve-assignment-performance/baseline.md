# Assignment baseline — 2026-12-15

An online SQLite backup from atlante was checked with `quick_check` and copied using the SQLite backup API into a unique standalone `compose.testing.yaml` project. The project used an isolated temporary mount, an allocated localhost port and a synthetic local administrator. `/api/environment` returned `testing: true`; the browser displayed the red TESTING ribbon. No production behavioral writes were made. Fixture: 158 teachers, 34 rows on the measured day, 59 days with assignments and six days with saved campus notices.

The current source was built in the container (Python 3.12); the browser was the Codex in-app browser, local to the container host. One existing ordinary assignment was repeatedly removed and restored. Eight HTTP samples per operation, using gzip and a fresh localhost connection each time:

| Request | Median total | Slowest total | Median first byte | Median transfer | Compressed / decoded response |
| --- | ---: | ---: | ---: | ---: | ---: |
| Remove | 422 ms | 462 ms | 422 ms | <0.1 ms | 20,170 / 76,154 bytes |
| Refresh after remove | 185 ms | 357 ms | 185 ms | 0.1 ms | 76,268 / 666,539 bytes |
| Add | 417 ms | 585 ms | 417 ms | <0.1 ms | 20,171 / 76,154 bytes |
| Refresh after add | 194 ms | 229 ms | 194 ms | 0.1 ms | 76,274 / 666,583 bytes |

First-byte measurements include server processing and localhost request overhead, not a pure backend profile. Transfer is only the interval between receiving headers and reading the complete response, on localhost; it is not representative of the production network. Each sample used the preceding refresh's concurrency token. Add and remove were confirmed in the browser and via successful HTTP responses.

Five browser interactions measured from automated click through the updated control becoming visible: remove median 936 ms, maximum 1,060 ms; add median 933 ms, maximum 1,052 ms. Opening the candidate list took median 292 ms, maximum 400 ms and is separate from add. These times include browser automation and observation overhead; they are not pure render timings. The browser tool did not expose resource or rendering performance timings, so rendering cannot be separately attributed, and baseline task 1.2 remains open. Production browser, network and atlante performance were not measured.

For comparable follow-up runs, the original private backup and temporary measurement scripts were retained in a mode-700 directory under `/tmp`; the test project and its writable database are disposable. Do not copy test data to production. Remove the retained copy once comparisons are finished.

## Request-local history reuse

After the reviewed change, the same source backup, day, assignment, eight-run HTTP method and isolated container setup produced median remove 281 ms (maximum 341 ms), add 281 ms (maximum 344 ms), refresh after remove 185 ms (maximum 213 ms), and refresh after add 178 ms (maximum 255 ms). Previous save medians were 422 ms and 417 ms respectively. These are local measurements and do not predict production latency. The existing 119 focused backend tests passed, including notice, authorization, conflicts and rollback behavior. The user requested that tests emphasize functionality rather than implementation details.

Deployed as `incoming-20261215T082113-54235`, source snapshot `8462188c246e0240002d27808082f6c8eb738f29e0f25ca9cc0483f30a87eaca`. The deployment script verified the recovery snapshot, replacement image, production HTTPS environment, source marker and frontend. The isolated test project was stopped; the private original and writable test copy remain available for follow-up.
