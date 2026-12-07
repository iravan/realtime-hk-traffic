---
name: run-workflow
description: 'How to write and run a dynamic workflow script with `run_workflow`: a Python script orchestrating agents with `agent`, `parallel`, `pipeline`, `phase`, `call_tool`, and `trajectory`. Use when work fans out over many independent or staged tasks (files, modules, bugs, review angles) or when the user asks for a workflow. Don''t use for a single delegated task (use a subagent) or legacy workflow files (see migrate-workflows).'
metadata:
    namespace: system
---
# Dynamic workflows with `run_workflow`

Use `run_workflow` when orchestration itself is code—loops, fan-out/aggregate, or staged pipelines—instead of issuing many manual subagent calls. The tool executes a Python script that spawns agents, calls tools, and aggregates results.

## Quick start

1. **Provide the script** via either `Script` (inline) or `ScriptPath` (absolute path, e.g. in the conversation scratch directory—easier to edit and rerun). Set exactly one.
2. **Call `run_workflow`**:
   - `Description`: one-line goal shown in the UI.
   - `Args` *(optional)*: JSON object exposed as the `args` dict in the script (validated against `workflow.json` when running a saved workflow).
   - `Cwd` *(optional)*: working directory; defaults to `WORKSPACES[0]`.
   - `WaitMsBeforeAsync` *(optional, up to `10000`)*: wait synchronously for fast scripts (e.g. `call_tool` fan-outs) before backgrounding; otherwise the workflow runs in the background and notifies you on completion.
3. **Inspect the result**: `Logs:` shows `log()` lines, `Output:` shows stdout/stderr/trailing expression, and each agent is linked from the workflow step.
4. **Iterate on errors**: uncaught exceptions stop the workflow and report the failing line—fix and rerun.

## Primitives

| Primitive | Behavior |
| --- | --- |
| `phase(name)` | Starts a named section; subsequent logs and agent cards group under it. |
| `log(*args)` | Appends a line to `Logs:` and the workflow UI. |
| `agent(prompt=None, schema=None, role=None, type_name="self", workspace="inherit", model=None)` | Declares a lazy agent (nothing runs until awaited or called). |
| `parallel(items, fn)` | Runs `fn(item)` concurrently and returns results in item order. One failure cancels siblings. |
| `pipeline(items, fn)` | Runs `fn(item)` sequentially and returns results in item order. |
| `call_tool(name, **args)` | Runs an allowed tool directly and returns its `str` output. |
| `trajectory(last=None, types=None, tools=None, min_index=None, max_index=None)` | Returns earlier conversation steps from before `run_workflow` started, oldest first. |

### `agent()` options

- `schema` *(required)*: JSON Schema (`dict` or JSON `str`). The agent returns its value via its `finish` tool, which validates against `schema`; exiting without calling `finish` fails the workflow. Use `{"type": "string"}` for free-form text.
- `role`: short card title (e.g. `"Security reviewer"`). Defaults to the first line of `prompt`, so set `role` or lead `prompt` with a concise title line.
- `type_name`: `"self"` (default, inherits your configuration) or any custom agent name.
- `workspace`: `"inherit"` (current workspace), `"branch"` (isolated clone for parallel edits), or `"share"` (new workspace sharing the underlying repo). Other values raise an error.
- `model`: `"inherit"` (default), `"flash_lite"`, `"flash"`, or `"pro"`. Prefer lighter tiers for simple, high-fan-out tasks.

### `parallel()` & `pipeline()` callbacks

- `fn(item)` must return an awaitable: an `agent()`, a call on a stateful agent, a nested `parallel()`/`pipeline()`, `call_tool()`, or an `async def` coroutine. Build per-item prompts/roles with f-strings.

## Execution modes for agents

- **Single-use (`await agent(...)`)**: runs once and returns the parsed `finish` value. Awaiting the same agent object twice reuses its first result. Never awaiting or calling an `agent()` means it never runs.
- **Multi-turn (`a = agent(...)`, then `await a(prompt, schema)`)**: keeps conversation context across turns (e.g. a reviewer verifying fixes).
  - `a`'s own `prompt` acts as standing instructions leading the first turn; `schema` on a call defaults to the agent's `schema`.
  - Turns on the same agent execute sequentially in start order.
  - A failed turn raises, leaving the agent usable for subsequent turns.
  - Do not both `await a` and call `a(...)` on the same agent.
  - `del a` terminates the agent once no references (including closures/lambdas) remain; all agents terminate when the workflow ends.

```python
reviewer = agent("You review Go code for correctness.", role="Reviewer")
bugs = await reviewer("List the bugs in foo.go.", {"type": "array", "items": {"type": "string"}})
fixes = await parallel(bugs, lambda b: agent(f"Fix: {b}", {"type": "string"}, workspace="branch"))
ok = await reviewer(f"Fixes made: {fixes}. Are all your bugs fixed?", {"type": "boolean"})
del reviewer
```

## Calling tools directly (`call_tool`)

Only tools listed for `call_tool` in the `run_workflow` tool description are callable:

- Returns a lazy promise; `await call_tool(name, **args)` passes the same arguments as a direct tool call and returns `str`.
- Raises `ToolError` (`.tool`, `.message`, `.denied`) on failure or denial. `.denied` is `True` when a pre-tool hook or permission check blocked the call before execution—catch it to skip denied calls without swallowing real errors.
- Workflows cannot prompt the user: any tool call requiring ungranted user approval is denied.
- Tool outputs are not returned to you automatically—`log()` or `print()` what you need.

```python
async def safe_read(path):
    try:
        return await call_tool("read_file", path=path)
    except ToolError as e:
        if e.denied:
            log(f"Skipped (denied): {path}")
            return None
        raise
```

## Inspecting earlier steps (`trajectory`)

Pass data you already know via `Args` or inline in the script. Use `await trajectory(...)` when you need to mine earlier conversation steps (such as a failed `run_command` output) without rerunning them, then pass only the relevant slice to child agents.

- Filters: `min_index` / `max_index` (inclusive on `step.index`), `types`, `tools`, and `last` (keeps the last `N` matching steps).
- Each `Step` is a `dict` with attribute access (missing fields return `None`):
  - `index` (`int`, 0-based), `type` (`"USER_INPUT"`, `"PLANNER_RESPONSE"`, `"SYSTEM_MESSAGE"`, `"GENERIC"`), `status` (`"DONE"`, `"ERROR"`, `"CLEARED"`).
  - Message steps set `text` (`str`).
  - Tool steps set `tool` (`str`), `args` (`dict`), and `output` (`str`, truncated at 200k chars).
- Only steps prior to the `run_workflow` call are returned. Evicted tool steps have `status == "CLEARED"` and `output == None`; read `transcript.jsonl` / `transcript_full.jsonl` when you need cleared outputs or steps added after the workflow began.

```python
steps = await trajectory(tools=["run_command"], last=20)
errors = [s.output for s in steps if s.status == "ERROR" and s.output]
log(f"Found {len(errors)} failed command(s)")
```

## Runtime environment & lifecycle

- **Python**: runs in a separate `python3` (>= 3.8 on `PATH`) process with top-level `await` and `async def` support.
- **Globals**: `args` (`dict`), `CONVERSATION_ID`, `STEP_INDEX`, `WORKSPACES` (tuple, primary first; empty if none).
- **Paths & imports**: relative paths resolve against `Cwd` (or `WORKSPACES[0]`). Local repo modules are not importable; installed library workflows are importable by name (`import <library>` / `from <library> import <name>`) and share the same primitives.
- **Outputs**: `print()`, `stderr`, child-process output, and a trailing expression's `repr` go to `Output:` (and are appended to error messages on failure).
- **Isolation & cancellation**: workflow agents are main agents (not subagents), hidden from the conversation list and linked from the workflow step. Agents cannot see the script or each other—include all needed context in each prompt and request concise, structured output. Stopping the parent conversation cancels all running workflow agents.

## End-to-end example

```python
phase("Discover")
files = await agent(
    "List the Go files under pkg/foo that call Bar(). Paths only.",
    schema={"type": "array", "items": {"type": "string"}},
    role="Find Bar() callers",
)

phase("Review")
reviews = await parallel(files, lambda f: agent(
    f"Review {f} for misuse of Bar(). Reply in 3 bullets or 'OK'.",
    schema={"type": "string"},
    role=f"Review {f}",
))
for path, review in zip(files, reviews):
    log(f"{path}: {review}")
```
