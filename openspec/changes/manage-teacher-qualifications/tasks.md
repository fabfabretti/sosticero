# Tasks

## 1. Persistent qualifications and compatibility

- [x] 1.1 Add validated qualification storage keyed by stable teacher identity, with authorized concurrent writes; verify invalid values and stale writes are rejected in backend tests.
- [x] 1.2 Initialize existing and newly imported identities using override precedence and the current role rule without overwriting saved choices; test repeated initialization, historical identities and subsequent imports.
- [x] 1.3 Integrate qualification data with backup, archive export and legacy restore normalization; test round trips and restoration of older data with overrides and unrelated records intact.

## 2. Paid finance

- [x] 2.1 Price paid assignments using the persisted qualification and atomically recalculate existing assignments when it changes; test historical and future assignments, both sedi, zero and missing rates, and unchanged budget settings.
- [x] 2.2 Consolidate financial configuration so legacy overrides cannot conflict with teacher qualifications; test existing overrides survive migration and stale configuration writes cannot revert choices.
- [x] 2.3 Update Banca Ore documentation to describe qualification management and recalculation; verify it matches the resulting controls and behavior.

## 3. Teacher administration

- [x] 3.1 Show and edit qualifications for imported and managed teachers in Gestione docenti, with validation and save feedback; verify access control, editing and persistence in frontend and backend tests.
- [x] 3.2 Add qualification selection to Nuovo docente and new long-term supplente creation, defaulting from the new person's role and preserving explicit selections; test both flows and role/CdC changes.
- [x] 3.3 Remove the duplicate classification editor from economic settings while retaining budget and rate editing; verify existing finance settings tests and update them for the new location.

## 4. Integration verification

- [x] 4.1 Run relevant backend and frontend tests and production build; verify creation, editing, Banca Ore recalculation and TESTING ribbon in a uniquely isolated compose.testing.yaml project, then stop that project.
- [x] 4.2 Deploy using ./scripts/deploy.sh and verify the release and production mount using read-only checks, following project deployment instructions.
