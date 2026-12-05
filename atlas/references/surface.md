# Superficie Atlas v1 (gerada)

Kernel `7b575922`; 27 tools. Nao editar a mao: `python3 scripts/gen_surface.py`.

## USER

| Tool | Parametros |
|---|---|
| `atlas.health` | - |
| `atlas.create_project` | name: str |
| `atlas.list_projects` | - |
| `atlas.get_project` | project_id: str |
| `atlas.archive_project` | project_id: str |
| `atlas.register_check_manifest` | project_id: str, manifest_id: str, manifest_payload: dict[str, Any] |
| `atlas.list_check_manifests` | project_id: str |
| `atlas.create_mission` | project_id: str, mission_id: str, tasks: list[dict[str, Any]], dependencies: Optional[list[dict[str, str]]] = None |
| `atlas.list_missions` | project_id: str |
| `atlas.get_mission` | project_id: str, mission_id: str |
| `atlas.archive_mission` | project_id: str, mission_id: str |
| `atlas.claim_task` | project_id: str, mission_id: Optional[str] = None, timeout_seconds: int = 300 |
| `atlas.renew_task_lease` | project_id: str, lease_id: str, fence_token: int, nonce: str, extend_seconds: int = 300 |
| `atlas.submit_task_result` | project_id: str, lease_id: str, fence_token: int, nonce: str, result_status: str = "COMPLETED", payload: Optional[dict[str, Any]] = None |
| `atlas.submit_task_review` | project_id: str, mission_id: str, task_id: str, execution_id: str, review_execution_id: str, verdict: str, rationale: str |
| `atlas.begin_upload` | project_id: str, mission_id: str, task_id: str, execution_id: str, lease_id: str, fence_token: int, nonce: str |
| `atlas.complete_upload` | project_id: str, session_id: str, data_text: Optional[str] = None, data_base64: Optional[str] = None, data_hex: Optional[str] = None |
| `atlas.request_verification` | project_id: str, mission_id: str, task_id: str, execution_id: str, snapshot_b64: str, image_digest: Optional[str] = None, wait_timeout_seconds: WaitTimeoutSeconds = 0, allow_sensitive_files: bool = False |
| `atlas.get_verification` | project_id: str, run_id: str |
| `atlas.verify_and_attest` | project_id: str, files: list[dict[str, Any]], checks: list[dict[str, Any]], mission_id: Optional[str] = None, task_id: Optional[str] = None, manifest_id: Optional[str] = None, image_digest: Optional[str] = None, wait_timeout_seconds: WaitTimeoutSeconds = MAX_WAIT_TIMEOUT_SECONDS, allow_sensitive_files: bool = False |
| `atlas.export_evidence` | project_id: str, mission_id: str |
| `atlas.get_usage` | project_id: str |

## ADMIN (fora do caminho padrao)

| Tool | Parametros |
|---|---|
| `atlas.create_account` | name: str, account_type: str = "USER" |
| `atlas.issue_api_key` | account_id: str |
| `atlas.rotate_api_key` | account_id: str |
| `atlas.list_api_keys` | account_id: str |
| `atlas.revoke_api_key` | key_id: str |

ADMIN cria conta e mexe em key; nao le projeto. O caminho padrao usa so USER.
