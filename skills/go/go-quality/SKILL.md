---
name: go-quality
description: Go quality: idiomatic error handling, context propagation, race-safe concurrency and table-driven tests. Use when writing or reviewing Go services, CLIs or workers.
---

# Go Quality

Category: go. Part of the skills library in this repository; the
eval dataset lives in `evals/skills/go/go-quality.json`.

## Workflow

1. Wrap errors with context using fmt.Errorf and %w; check every returned error.
2. Propagate context.Context through call chains and honor cancellation in loops and IO.
3. Keep goroutine ownership clear: whoever starts one knows how it stops.
4. Write table-driven tests and run go vet plus go test -race for concurrent code.
5. Format with gofmt and keep interfaces small and defined by the consumer.

## Rules

- Never ignore an error return to keep code short.
- Do not start a goroutine without a stop path.
- Shared state needs synchronization or a channel, never hope.

## Output

Changes with gofmt, vet and test commands and their actual results.
