---
name: spring-boot-quality
description: Java and Spring Boot quality: layered design, transaction boundaries, validation, testing with JUnit and slice tests. Use when writing or reviewing Java or Spring Boot services, REST APIs or batch jobs.
---

# Spring Boot Quality

Category: java. Part of the skills library in this repository; the
eval dataset lives in `evals/skills/java/spring-boot-quality.json`.

## Workflow

1. Keep controllers thin: validation and mapping at the edge, business rules in services, persistence in repositories.
2. Declare transaction boundaries on service methods and keep them short; no remote calls inside a transaction.
3. Validate request DTOs with bean validation and return consistent error responses.
4. Test services with unit tests and controllers with slice tests; use Testcontainers for real database behavior when available.
5. Run the build and tests with the project wrapper and report real output.

## Rules

- Never expose JPA entities directly as API responses.
- Do not catch Exception and swallow it; log with context or rethrow typed.
- Field injection and static state are not shortcuts; use constructor injection.

## Output

Changes with build and test commands and their actual results.
