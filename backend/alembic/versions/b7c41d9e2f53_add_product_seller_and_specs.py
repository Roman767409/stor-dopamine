"""add seller and specs columns to products

Revision ID: b7c41d9e2f53
Revises: e5fa386abf40
Create Date: 2026-11-30 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'b7c41d9e2f53'
down_revision: Union[str, Sequence[str], None] = 'e5fa386abf40'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema. The demo values are filled by seed.py."""
    op.add_column('products', sa.Column('seller', sa.String(length=80), nullable=True))
    op.add_column('products', sa.Column('specs', postgresql.JSONB(astext_type=sa.Text()), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('products', 'specs')
    op.drop_column('products', 'seller')
