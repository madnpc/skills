# GLOSSARY.md Format

## Structure

```md
# {Context Name}

{One or two sentence description of what this context is and why it exists.}

## Language

**Order**:
{A one or two sentence description of the term}
_Avoid_: Purchase, transaction

**Invoice**:
A request for payment for an **Order**, sent to its **Customer** after delivery.
_Avoid_: Bill, payment request

**Customer**:
A person or organization that places an **Order**.
_Avoid_: Client, buyer, account
```

## Rules

- **Be opinionated.** When multiple words exist for the same concept, pick the best one and list the others under `_Avoid_`.
- **Keep definitions tight.** One or two sentences maximum. Define what the term is, not what it does.
- **在定义中加粗其他术语表条目。** 定义引用其他术语时，使用 `**Order**` 这样的格式，并在句子中说明二者的关系。
- **Only include terms specific to this project's context.** General programming concepts such as timeouts, error types, and utility patterns do not belong even when the project uses them extensively. Before adding a term, ask whether it is unique to this context or a general programming concept; only the former belongs.
- **Group terms under subheadings** when natural clusters emerge. If all terms belong to one cohesive area, a flat list is fine.

## Single vs multi-context repositories

**Single context (most repositories):** One `GLOSSARY.md` at the repository root.

**Multiple contexts:** A `GLOSSARY-MAP.md` at the repository root lists the contexts, where they live, and how they relate:

```md
# Glossary Map

## Contexts

- [Ordering](./src/ordering/GLOSSARY.md): receives and tracks customer orders
- [Billing](./src/billing/GLOSSARY.md): generates invoices and processes payments
- [Fulfillment](./src/fulfillment/GLOSSARY.md): manages warehouse picking and shipping

## Relationships

- **Ordering → Fulfillment**: Ordering emits `OrderPlaced` events; Fulfillment consumes them to start picking
- **Fulfillment → Billing**: Fulfillment emits `ShipmentDispatched` events; Billing consumes them to generate invoices
- **Ordering ↔ Billing**: Shared types for `CustomerId` and `Money`
```

Reuse an existing `CONTEXT.md` or `CONTEXT-MAP.md` with the same structure. For a new glossary, infer which structure applies:

- If `GLOSSARY-MAP.md` exists, read it to find contexts.
- If only a root `GLOSSARY.md` exists, use a single context.
- If neither naming convention exists, create a root `GLOSSARY.md` lazily when the first term is resolved.

When multiple contexts exist, infer which one the current topic relates to. If unclear, ask.
