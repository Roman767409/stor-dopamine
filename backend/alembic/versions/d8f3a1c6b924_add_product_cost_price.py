"""add products.cost_price (admin analytics: profit and margin)

Revision ID: d8f3a1c6b924
Revises: c4e9a2b7d815
Create Date: 2026-12-08 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'd8f3a1c6b924'
down_revision: Union[str, Sequence[str], None] = 'c4e9a2b7d815'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema. Existing products get NULL (cost unknown); seed.py fills
    the seeded ones."""
    op.add_column(
        'products',
        sa.Column('cost_price', sa.Numeric(precision=12, scale=2), nullable=True),
    )
    op.create_check_constraint(
        'ck_products_cost_price_nonneg',
        'products',
        'cost_price IS NULL OR cost_price >= 0',
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint('ck_products_cost_price_nonneg', 'products', type_='check')
    op.drop_column('products', 'cost_price')
