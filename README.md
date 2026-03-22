# jsonl

A streaming CLI for filtering, selecting, and aggregating JSONL logs.

## Requirements

- Node.js 18+

## Install

```bash
npm install
```

## Usage

```bash
jsonl filter sample.jsonl --where "level=error"
jsonl filter sample.jsonl --where "status>=500"
jsonl filter sample.jsonl --where "user.id=123"

jsonl select sample.jsonl --fields "time,level,message"

jsonl stats sample.jsonl --field level
jsonl stats sample.jsonl --field level --op avg --value-field duration --pretty

jsonl filter sample.jsonl --where "level=error" | jsonl select --fields "time,message"
```

## Notes

- Input can be a file path or `stdin`.
- `filter` supports `=`, `!=`, `>`, `<`, `>=`, `<=`.
- Nested fields use dot notation such as `user.id`.
- Invalid JSON lines are skipped and counted.
- `stats` outputs JSON. `filter` and `select` output JSON per record.
