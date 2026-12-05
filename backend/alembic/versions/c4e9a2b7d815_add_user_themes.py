"""add active_theme and owned_themes to users (Extras)

Revision ID: c4e9a2b7d815
Revises: b7c41d9e2f53
Create Date: 2026-12-05 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'c4e9a2b7d815'
down_revision: Union[str, Sequence[str], None] = 'b7c41d9e2f53'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema. Existing users get the defaults: classic theme, nothing bought."""
    op.add_column(
        'users',
        sa.Column(
            'active_theme',
            sa.String(length=20),
            server_default='classic',
            nullable=False,
        ),
    )
    op.add_column(
        'users',
        sa.Column(
            'owned_themes',
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('users', 'owned_themes')
    op.drop_column('users', 'active_theme')
