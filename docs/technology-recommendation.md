# Technology Recommendation

## Decision Matrices

- [Team backend matrix](https://docs.google.com/spreadsheets/d/1M-4ToOz-NjTGxR_l0kOFmvNQ0ULlVwMEC8gh35OU_nk/edit#gid=756772073)
- [Team frontend matrix](https://docs.google.com/spreadsheets/d/1M-4ToOz-NjTGxR_l0kOFmvNQ0ULlVwMEC8gh35OU_nk/edit#gid=117292013)
- [Persistence matrix](https://docs.google.com/spreadsheets/d/1M-4ToOz-NjTGxR_l0kOFmvNQ0ULlVwMEC8gh35OU_nk/edit#gid=2048937631)
- Individual matrices for [Ilona](https://docs.google.com/spreadsheets/d/1twHbK551b4CI4GFLkkWniqiNZWsYUr14dbU8lCyHO7A/edit), [Alexandre](https://docs.google.com/spreadsheets/d/13-qj1WKB2eQWBl9bPI436e-SxumV09I2TU_dwbQiJCo/edit), and [Nathan](https://docs.google.com/spreadsheets/d/19xc7lLDKOzmoDMLpgAmSILWqii0spAlxUb_s-P4kO2M/edit).

## Recommendation

We selected **Node.js** for the application server, **React with Vite** for the web client, and **PostgreSQL** for persistence. The team matrices average three individual assessments. Node.js leads the backend comparison with 73/85, followed by Python with 69/85 and Go with 66/85. React with Vite leads the frontend comparison with a displayed score of 71/85, followed by Vue with 63/85. PostgreSQL leads the persistence matrix with 62/65. Its scores are preliminary estimates based on documentation.

The two criteria that most influenced this recommendation were team experience and support for the workflow builder. Node.js received the highest team experience score among the backend options. On the web side, React scored well on both criteria. React Flow gives us a basis for connecting triggers, conditions, and reactions visually.

The technical evaluations differed on the backend. Nathan gave Go 5/5 for maintainability and testability, while Ilona and Alexandre gave it 4/5. For Node.js, Nathan gave 4/5 and the other two matrices recorded 3/5. The current decision follows the overall weighted result. The team should verify this criterion by comparing how each option tests a small workflow execution.

PostgreSQL gives us constraints for related data and transactions for updates that must succeed together. It also lets us store flexible workflow configuration in JSONB. The trade-off is running and configuring a separate database service. We plan to manage that setup through Docker Compose and verify it by saving a workflow, recording an execution, and rejecting a duplicate event. We will also validate the web choice by building a small graph and testing its main editing actions with a keyboard.

## Implementation Tools

- **OpenAPI** will describe the HTTP contract used by both clients.
- **Docker Compose** will make the application environment reproducible.
- The HTTP framework, database access layer, and Android stack still need to be recorded once selected.

### Workflow builder interaction

The editor uses a React Flow canvas and a side panel. A list is compact for a
linear workflow, but a canvas can show where reactions attach once a condition
splits the workflow into two branches. A wizard would make those connections
harder to see while editing existing workflows. The side panel keeps parameter
fields next to the selected node and generates them from the API catalogue.
