# Adopt the loop as the way of working

Thread: Method. Status: decided when this repository was created from the loop kit template.

## {{OWNER}}'s words

{{OWNER}} created this repository from the loop kit and set up the Claude project with its instructions (SETUP.md).

## Facts given before the questions

- The kit packages rules, process documents, checks and workflows that ran on a first app on the same stack (GitHub, Cloudflare Workers, D1, R2, Access, Workers Builds) with a Claude coordinator project.
- What the kit leaves open is listed in SETUP.md, section "Choices to make in the first week".

## Decisions

1. The rules of [rules.md](../rules.md) apply from the first commit.
2. Review threads run on {{REVIEW_MODEL}}; Build threads run on {{BUILD_MODEL}} (rules s. 8, "Review on another model"). Not chosen: one model for both.
3. Trace gates fail for all work from the first specification: the legacy lists stay empty (vv-method s. 7).

## Choices beyond the decisions, to confirm

- The kit's starting NF rows, threat rows and risk rows stand until the first quarterly review re-reads them against the app.
