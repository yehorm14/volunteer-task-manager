"""Index tasks by (owner_id, status) and drop the unused title and description indexes.

Revision ID: 0005
Revises: 0004

Every task query filters on owner_id (lists and totals also on status), and nothing indexed it.
The b-tree index on description also broke Postgres inserts: a 5000-character description that
does not compress (for example random Cyrillic text) exceeds the 8191-byte index row limit and
fails with ProgramLimitExceeded. No query searches by title or description.
"""
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_index("ix_tasks_description", table_name="tasks")
    op.drop_index("ix_tasks_title", table_name="tasks")
    op.create_index("ix_tasks_owner_id_status", "tasks", ["owner_id", "status"])


def downgrade() -> None:
    op.drop_index("ix_tasks_owner_id_status", table_name="tasks")
    op.create_index("ix_tasks_title", "tasks", ["title"])
    op.create_index("ix_tasks_description", "tasks", ["description"])
