# Changelog

## 0.3.5

- Pin permissions for new Pi agents on `agent/created` after session setup. This fixes scheduled Pi runs on DSH 0.2.2-rc.5, which rejects appends during `session/created`.
- Keep saved permissions when a Pi session resumes and reuse equivalent permission events already written during setup.
