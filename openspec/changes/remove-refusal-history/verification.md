# Verification

- The 63 focused refusal and campus-notice backend tests passed with host access. Focused refusal UI tests and the production build passed. The wider sidebar file had two unrelated permit-table fixture failures (78 of 80 passed).
- An isolated testing project used a disposable data mount and allocated localhost port; `/api/environment` returned `testing: true` and the red ribbon was visible. Synthetic browser checks verified cancellation, keyboard confirmation, row-specific removal, reload persistence and narrow-screen confirmation. The test project was stopped.
- Deployed `incoming-20261217T075311-35179`, source snapshot `177459b98b6d552345c77d8b67526f5c624f19b678f843b941ef7e044ab46d94`. The deployment script verified the recovery snapshot, image, production environment, source marker and frontend over HTTPS. The release includes the previously existing assignment-performance edits with explicit user approval; no production behavioral writes were used.
